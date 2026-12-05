import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { app, prisma, request, resetDb, signedInAgent } from './helpers.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('Authentification', () => {
  it("crée un compte, ouvre une session httpOnly et ne stocke jamais le mot de passe en clair", async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'Lea@Example.com', password: 'motdepasse-solide', name: 'Léa' });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('lea@example.com');
    expect(res.body.user).not.toHaveProperty('passwordHash');
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/^cookroute_session=/);
    expect(cookie).toMatch(/HttpOnly/i);

    const stored = await prisma.user.findUnique({ where: { email: 'lea@example.com' } });
    expect(stored.passwordHash).toBeTruthy();
    expect(stored.passwordHash).not.toContain('motdepasse-solide');
  });

  it('refuse un mot de passe trop court et un e-mail déjà utilisé', async () => {
    const short = await request(app).post('/api/auth/register').send({ email: 'a@example.com', password: 'court' });
    expect(short.status).toBe(400);

    await signedInAgent('b@example.com');
    const dup = await request(app).post('/api/auth/register').send({ email: 'b@example.com', password: 'motdepasse-solide' });
    expect(dup.status).toBe(409);
  });

  it('renvoie le même message que le compte existe ou non (pas de fuite)', async () => {
    await signedInAgent('c@example.com');
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: 'c@example.com', password: 'mauvais-mot-de-passe' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'inconnu@example.com', password: 'mauvais-mot-de-passe' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error).toBe(unknownEmail.body.error);
  });

  it('connecte, lit la session puis la ferme', async () => {
    await signedInAgent('d@example.com');
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: 'd@example.com', password: 'motdepasse-solide' });
    expect(login.status).toBe(200);

    expect((await agent.get('/api/auth/me')).body.user.email).toBe('d@example.com');
    await agent.post('/api/auth/logout');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('ignore un jeton falsifié', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'cookroute_session=faux.jeton.signature');
    expect(res.status).toBe(401);
  });
});
