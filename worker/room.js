/**
 * One public room: a Durable Object that holds the WebSockets of everyone walking the same neighbourhood. Poses are
 * broadcast and forgotten: nothing is written to history. SQLite is initialised so the class runs on the Workers Free
 * plan (new_sqlite_classes); the table stays empty of player data.
 *
 * Hibernation: each socket's attachment is { id, name, character, pose, at, lastPoseAt, lastNameAt, lastRoundAt, joined }.
 */
import { DurableObject } from 'cloudflare:workers';
import { CAP, STALE_MS, cleanName, cleanCharacter, parseMessage, poseAllowed, nameAllowed, roundAllowed } from './protocol.js';

const json = (o) => JSON.stringify(o);
const isWs = (request) => request.headers.get('Upgrade')?.toLowerCase() === 'websocket';

export class RoomDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_meta (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        )
      `);
    });
  }

  /** How many sockets are in the room (the lobby uses this to overflow to the next public room). */
  count() {
    return this.live().length;
  }

  live() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
  }

  session(ws) {
    return ws.deserializeAttachment();
  }

  broadcast(from, payload) {
    const text = typeof payload === 'string' ? payload : json(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws !== from && ws.readyState === WebSocket.OPEN) {
        try { ws.send(text); } catch { /* gone */ }
      }
    }
  }

  players() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      const s = this.session(ws);
      if (s?.joined) out.push({ id: s.id, name: s.name, character: s.character, pose: s.pose ?? null });
    }
    return out;
  }

  async fetch(request) {
    if (!isWs(request)) {
      return Response.json({ count: this.count(), cap: CAP });
    }
    if (this.count() >= CAP) return new Response('room full', { status: 409 });

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const id = crypto.randomUUID();
    server.serializeAttachment({
      id, name: 'Walker', character: 'local', pose: null, at: Date.now(),
      lastPoseAt: 0, lastNameAt: 0, lastRoundAt: 0, joined: false,
    });
    await this.arm();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    const now = Date.now();
    const session = this.session(ws);
    if (!session) return;
    const msg = parseMessage(typeof message === 'string' ? message : '');
    if (!msg) return;

    if (msg.t === 'ping') {
      session.at = now;
      ws.serializeAttachment(session);
      return;
    }

    if (msg.t === 'join') {
      if (session.joined) return;
      session.joined = true;
      session.name = cleanName(msg.name);
      session.character = cleanCharacter(msg.character);
      session.at = now;
      ws.serializeAttachment(session);
      const others = this.players().filter((p) => p.id !== session.id);
      try {
        ws.send(json({ t: 'welcome', id: session.id, players: others, count: this.count() }));
      } catch { /* gone */ }
      this.broadcast(ws, { t: 'join', id: session.id, name: session.name, character: session.character, count: this.count() });
      return;
    }

    if (!session.joined) return;

    if (msg.t === 'name') {
      if (!nameAllowed(now, session.lastNameAt)) return;
      session.name = cleanName(msg.name);
      session.lastNameAt = now;
      session.at = now;
      if (session.pose) session.pose = { ...session.pose, name: session.name };
      ws.serializeAttachment(session);
      this.broadcast(ws, { t: 'name', id: session.id, name: session.name });
      return;
    }

    if (msg.t === 'pose') {
      if (!poseAllowed(now, session.lastPoseAt)) return;
      const pose = { x: msg.x, z: msg.z, y: msg.y, heading: msg.heading, speed: msg.speed, mode: msg.mode, activity: msg.activity, character: msg.character, name: session.name };
      session.pose = pose;
      session.character = pose.character;
      session.at = now;
      session.lastPoseAt = now;
      ws.serializeAttachment(session);
      this.broadcast(ws, { t: 'pose', id: session.id, ...pose });
      return;
    }

    if (msg.t === 'round') {
      if (!roundAllowed(now, session.lastRoundAt)) return;
      session.lastRoundAt = now;
      session.at = now;
      ws.serializeAttachment(session);
      this.broadcast(ws, { t: 'round', id: session.id, homeId: msg.homeId, fromId: msg.fromId });
    }
  }

  async webSocketClose(ws, code, reason) {
    this.drop(ws);
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) ws.close(code, reason);
    else ws.close();
  }

  async webSocketError(ws) {
    this.drop(ws);
  }

  drop(ws) {
    const session = this.session(ws);
    if (!session?.joined) return;
    session.joined = false;
    try { ws.serializeAttachment(session); } catch { /* already gone */ }
    const count = this.live().filter((s) => s !== ws).length;
    this.broadcast(ws, { t: 'leave', id: session.id, count });
  }

  async alarm() {
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const s = this.session(ws);
      if (s && now - (s.at ?? 0) > STALE_MS) {
        this.drop(ws);
        try { ws.close(4000, 'stale'); } catch { /* already closed */ }
      }
    }
    if (this.ctx.getWebSockets().length) await this.arm();
  }

  async arm() {
    if (await this.ctx.storage.getAlarm()) return;
    await this.ctx.storage.setAlarm(Date.now() + STALE_MS);
  }
}
