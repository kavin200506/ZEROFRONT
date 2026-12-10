import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type { AddressInfo } from 'node:net';
import type {
  BattleRoomSummary,
  ClientToServerEvents,
  ServerToClientEvents
} from '@zerofront/shared';
import { createServerWithSockets } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { BattleRoomModel } from '../models/battleRoom.model.js';
import { ScenarioModel } from '../models/scenario.model.js';
import { SessionModel } from '../models/session.model.js';
import { TeamModel } from '../models/team.model.js';
import { UserModel } from '../models/user.model.js';
import { seedScenariosFromDisk } from '../modules/scenarios/scenarios.service.js';

function extractCookieValue(
  setCookieHeaders: string[] | string | undefined,
  name: string
): string | null {
  if (!setCookieHeaders) return null;
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
  for (const header of list) {
    const [pair] = header.split(';');
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (key === name) {
      return decodeURIComponent(val);
    }
  }
  return null;
}

describe('Milestone 1 — Auth, RBAC, CSRF, Teams, Lobby & Socket.IO Gates', () => {
  let mongoServer: MongoMemoryServer;
  let baseUrl: string;
  let httpServer: ReturnType<typeof createServerWithSockets>['httpServer'];
  let ioServer: ReturnType<typeof createServerWithSockets>['io'];

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri());
    await seedScenariosFromDisk();

    const server = createServerWithSockets();
    httpServer = server.httpServer;
    ioServer = server.io;

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    ioServer.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await disconnectDatabase();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      SessionModel.deleteMany({}),
      TeamModel.deleteMany({}),
      BattleRoomModel.deleteMany({})
    ]);
  });

  it('Gate 1: prevents role escalation to admin during student registration', async () => {
    const agent = request.agent(baseUrl);
    const res = await agent
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'attacker_reg',
        email: 'attacker@student.edu',
        password: 'Password123!',
        role: 'admin'
      });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('student');

    const dbUser = await UserModel.findOne({ username: 'attacker_reg' });
    expect(dbUser?.role).toBe('student');

    const adminRes = await agent.get('/api/admin/overview');
    expect(adminRes.status).toBe(403);
  });

  it('Gate 2: rejects POST /api/teams without X-CSRF-Token or with mismatched Origin (403)', async () => {
    const agent = request.agent(baseUrl);
    const reg = await agent
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'alice',
        email: 'alice@student.edu',
        password: 'Password123!'
      });

    const csrfToken = reg.body.csrfToken as string;
    expect(csrfToken).toBeTruthy();

    // Missing CSRF token -> 403
    const missingCsrf = await agent
      .post('/api/teams')
      .set('Origin', env.FRONTEND_URL)
      .send({ name: 'Red Hawks' });
    expect(missingCsrf.status).toBe(403);
    expect(missingCsrf.body.error.code).toBe('CSRF_INVALID');

    // Invalid CSRF token -> 403
    const badCsrf = await agent
      .post('/api/teams')
      .set('Origin', env.FRONTEND_URL)
      .set('X-CSRF-Token', 'forged_token')
      .send({ name: 'Red Hawks' });
    expect(badCsrf.status).toBe(403);
    expect(badCsrf.body.error.code).toBe('CSRF_INVALID');

    // Mismatched Origin even with valid CSRF -> 403
    const badOrigin = await agent
      .post('/api/teams')
      .set('Origin', 'https://evil-attacker.example')
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Red Hawks' });
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.error.code).toBe('ORIGIN_INVALID');

    // Valid Origin + valid CSRF -> 201
    const ok = await agent
      .post('/api/teams')
      .set('Origin', env.FRONTEND_URL)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Red Hawks' });
    expect(ok.status).toBe(201);
    expect(ok.body.team.name).toBe('Red Hawks');
  });

  it('Gate 3: revokes session on logout and rejects old cookie reuse immediately', async () => {
    const res = await request(baseUrl)
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'bob',
        email: 'bob@student.edu',
        password: 'Password123!'
      });

    const accessCookie = extractCookieValue(res.headers['set-cookie'], 'zf_access');
    const csrfToken = res.body.csrfToken as string;
    expect(accessCookie).toBeTruthy();

    // Cookie works before logout
    const meBefore = await request(baseUrl)
      .get('/api/auth/me')
      .set('Cookie', `zf_access=${accessCookie}`);
    expect(meBefore.status).toBe(200);

    // Logout revokes session in MongoDB
    const logoutRes = await request(baseUrl)
      .post('/api/auth/logout')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', `zf_access=${accessCookie}; zf_csrf=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);

    // Reusing old cookie must fail with 401
    const meAfter = await request(baseUrl)
      .get('/api/auth/me')
      .set('Cookie', `zf_access=${accessCookie}`);
    expect(meAfter.status).toBe(401);
  });

  it('Gate 4: rejects unauthenticated or mismatched-Origin Socket.IO handshakes', async () => {
    // 1. Unauthenticated connection rejected
    await expect(
      new Promise<void>((resolve, reject) => {
        const s = ioClient(baseUrl, {
          extraHeaders: { origin: env.FRONTEND_URL },
          reconnection: false
        });
        s.on('connect', () => {
          s.disconnect();
          reject(new Error('Should not have connected without cookie'));
        });
        s.on('connect_error', (err) => {
          s.disconnect();
          resolve();
          void err;
        });
      })
    ).resolves.toBeUndefined();

    // Register user to obtain valid session cookie
    const reg = await request(baseUrl)
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'charlie',
        email: 'charlie@student.edu',
        password: 'Password123!'
      });
    const accessCookie = extractCookieValue(reg.headers['set-cookie'], 'zf_access');

    // 2. Valid cookie + evil Origin rejected (CSWSH defense)
    await expect(
      new Promise<void>((resolve, reject) => {
        const s = ioClient(baseUrl, {
          extraHeaders: {
            origin: 'https://evil-site.example',
            cookie: `zf_access=${accessCookie}`
          },
          reconnection: false
        });
        s.on('connect', () => {
          s.disconnect();
          reject(new Error('Should not have connected with evil Origin'));
        });
        s.on('connect_error', () => {
          s.disconnect();
          resolve();
        });
      })
    ).resolves.toBeUndefined();

    // 3. Valid cookie + allowed Origin succeeds
    await expect(
      new Promise<void>((resolve, reject) => {
        const s = ioClient(baseUrl, {
          extraHeaders: {
            origin: env.FRONTEND_URL,
            cookie: `zf_access=${accessCookie}`
          },
          reconnection: false
        });
        s.on('connect', () => {
          s.disconnect();
          resolve();
        });
        s.on('connect_error', (err) => {
          s.disconnect();
          reject(err);
        });
      })
    ).resolves.toBeUndefined();
  });

  it('Gate 5: two students create a team, join a battle lobby (red/blue), and sync ready state in real time', async () => {
    const agentA = request.agent(baseUrl);
    const agentB = request.agent(baseUrl);
    const agentOutsider = request.agent(baseUrl);

    const regA = await agentA
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'student_red',
        email: 'red@student.edu',
        password: 'Password123!'
      });
    const csrfA = regA.body.csrfToken as string;
    const cookieA = extractCookieValue(regA.headers['set-cookie'], 'zf_access');

    const regB = await agentB
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'student_blue',
        email: 'blue@student.edu',
        password: 'Password123!'
      });
    const csrfB = regB.body.csrfToken as string;

    await agentOutsider
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'outsider',
        email: 'outsider@student.edu',
        password: 'Password123!'
      });

    // Team creation & invite join
    const teamRes = await agentA
      .post('/api/teams')
      .set('Origin', env.FRONTEND_URL)
      .set('X-CSRF-Token', csrfA)
      .send({ name: 'Cyber Vanguard' });
    expect(teamRes.status).toBe(201);
    const inviteCode = teamRes.body.team.inviteCode as string;

    const joinTeamRes = await agentB
      .post('/api/teams/join')
      .set('Origin', env.FRONTEND_URL)
      .set('X-CSRF-Token', csrfB)
      .send({ inviteCode });
    expect(joinTeamRes.status).toBe(200);
    expect(joinTeamRes.body.team.members).toHaveLength(2);

    // Fetch seeded Scenario 1
    const scenario = await ScenarioModel.findOne({ slug: 'operation-glassgate' });
    expect(scenario).toBeTruthy();

    // Student A creates room on Red side
    const createRoomRes = await agentA
      .post('/api/rooms')
      .set('Origin', env.FRONTEND_URL)
      .set('X-CSRF-Token', csrfA)
      .send({
        title: 'GlassGate Practice Match',
        scenarioId: scenario!._id.toString(),
        mode: 'team_vs_team',
        side: 'red'
      });
    expect(createRoomRes.status).toBe(201);
    const room = createRoomRes.body.room as BattleRoomSummary;

    // Student B joins on Blue side
    const joinRoomRes = await agentB
      .post('/api/rooms/join')
      .set('Origin', env.FRONTEND_URL)
      .set('X-CSRF-Token', csrfB)
      .send({ roomCode: room.roomCode, side: 'blue' });
    expect(joinRoomRes.status).toBe(200);
    expect(joinRoomRes.body.room.participants).toHaveLength(2);

    // Outsider cannot inspect room
    const outsiderGet = await agentOutsider.get(`/api/rooms/${room.id}`);
    expect(outsiderGet.status).toBe(403);

    // Student A connects to Socket.IO, joins room channel, and receives real-time ready update
    const socketA: Socket<ServerToClientEvents, ClientToServerEvents> = ioClient(
      baseUrl,
      {
        extraHeaders: {
          origin: env.FRONTEND_URL,
          cookie: `zf_access=${cookieA}`
        },
        reconnection: false
      }
    );

    try {
      await new Promise<void>((resolve, reject) => {
        socketA.on('connect', () => {
          socketA.emit('room:join', { roomId: room.id }, (ack) => {
            if (ack.ok) resolve();
            else reject(new Error(ack.error));
          });
        });
        socketA.on('connect_error', reject);
      });

      const readyPromise = new Promise<BattleRoomSummary>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Timed out waiting for room:state')),
          5000
        );
        socketA.on('room:state', (state) => {
          const bluePlayer = state.participants.find(
            (p) => p.username === 'student_blue'
          );
          if (bluePlayer?.isReady) {
            clearTimeout(timer);
            resolve(state);
          }
        });
      });

      const readyRes = await agentB
        .patch(`/api/rooms/${room.id}/ready`)
        .set('Origin', env.FRONTEND_URL)
        .set('X-CSRF-Token', csrfB)
        .send({ isReady: true });
      expect(readyRes.status).toBe(200);

      const updatedViaSocket = await readyPromise;

      const blue = updatedViaSocket.participants.find(
        (p) => p.username === 'student_blue'
      );
      expect(blue?.side).toBe('blue');
      expect(blue?.isReady).toBe(true);
    } finally {
      socketA.disconnect();
    }
  });

  it('Gate 6 (RBAC & Ban): allows admin overview and revokes sessions/sockets when banning a student', async () => {
    const adminAgent = request.agent(baseUrl);
    const studentAgent = request.agent(baseUrl);

    const regAdmin = await adminAgent
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'admin_op',
        email: 'admin@zerofront.edu',
        password: 'Password123!'
      });
    const csrfAdmin = regAdmin.body.csrfToken as string;
    await UserModel.updateOne(
      { username: 'admin_op' },
      { $set: { role: 'admin' } }
    );

    const regStudent = await studentAgent
      .post('/api/auth/register')
      .set('Origin', env.FRONTEND_URL)
      .send({
        username: 'target_student',
        email: 'target@student.edu',
        password: 'Password123!'
      });
    const studentId = regStudent.body.user.id as string;
    const studentCookie = extractCookieValue(
      regStudent.headers['set-cookie'],
      'zf_access'
    );

    const studentSocket: Socket<ServerToClientEvents, ClientToServerEvents> =
      ioClient(baseUrl, {
        extraHeaders: {
          origin: env.FRONTEND_URL,
          cookie: `zf_access=${studentCookie}`
        },
        reconnection: false
      });

    await new Promise<void>((resolve, reject) => {
      studentSocket.on('connect', () => resolve());
      studentSocket.on('connect_error', reject);
    });

    const disconnectedPromise = new Promise<void>((resolve) => {
      studentSocket.on('disconnect', () => resolve());
    });

    const overviewRes = await adminAgent.get('/api/admin/overview');
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.users.length).toBeGreaterThanOrEqual(2);

    const banRes = await adminAgent
      .patch(`/api/admin/users/${studentId}/ban`)
      .set('Origin', env.FRONTEND_URL)
      .set('X-CSRF-Token', csrfAdmin)
      .send({ isBanned: true });
    expect(banRes.status).toBe(200);
    expect(banRes.body.user.isBanned).toBe(true);

    await disconnectedPromise;

    const studentMeAfterBan = await studentAgent.get('/api/auth/me');
    expect(studentMeAfterBan.status).toBe(401);
    studentSocket.disconnect();
  });
});
