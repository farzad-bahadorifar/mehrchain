import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { randomBytes } from 'node:crypto';
import { AddressInfo } from 'node:net';
import { sign } from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { authThrottling } from './auth-throttling';
import { JwtStrategy } from './jwt.strategy';

describe('Protected profile over loopback HTTP', () => {
  const secret = randomBytes(32).toString('hex');
  const lookup = jest.fn().mockResolvedValue({ id: 'owner', authVersion: 1 });
  const getMe = jest.fn((id: string) => ({ id }));
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const previous = process.env['JWT_SECRET'];
    process.env['JWT_SECRET'] = secret;
    try {
      const module = await Test.createTestingModule({
        imports: [ThrottlerModule.forRoot(authThrottling(false))],
        controllers: [AuthController],
        providers: [
          JwtStrategy,
          { provide: PrismaService, useValue: { user: { findUnique: lookup } } },
          { provide: AuthService, useValue: { getMe } },
        ],
      }).compile();
      app = module.createNestApplication();
      app.setGlobalPrefix('api');
      await app.listen(0, '127.0.0.1');
      url =
        'http://127.0.0.1:' + (app.getHttpServer().address() as AddressInfo).port + '/api/auth/me';
    } finally {
      if (previous === undefined) delete process.env['JWT_SECRET'];
      else process.env['JWT_SECRET'] = previous;
    }
  });
  afterAll(async () => app?.close());
  beforeEach(() => jest.clearAllMocks());

  const claims = { sub: 'owner', authVersion: 1 };
  it.each(['expired', 'malformed', 'missing'])(
    'rejects %s credentials before lookup',
    async (kind) => {
      const token = kind === 'expired' ? sign(claims, secret, { expiresIn: -60 }) : 'invalid';
      const result = await fetch(url, {
        headers: kind === 'missing' ? {} : { Authorization: 'Bearer ' + token },
      });
      expect(result.status).toBe(401);
      expect(lookup).not.toHaveBeenCalled();
      expect(getMe).not.toHaveBeenCalled();
    },
  );

  it('passes the authenticated subject to the profile service', async () => {
    const token = sign(claims, secret, { expiresIn: 60 });
    const result = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ id: 'owner' });
    expect(result.headers.get('cache-control')).toContain('no-store');
  });
});
