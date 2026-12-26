import 'reflect-metadata';
import 'dotenv/config';
import { Controller, Get, Post, Req, Body, Module, HttpException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BookingFacade } from './facade.js';
import { seed, available, due, quote, type State, type Role } from './domain.js';
const mode = process.env.APP_MODE || 'demo';
if (!['demo', 'supabase'].includes(mode)) throw Error('APP_MODE must be demo or supabase');
if (process.env.NODE_ENV === 'production' && mode !== 'supabase')
  throw Error('Demo identities cannot run in production.');
const db =
  mode === 'supabase'
    ? createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { persistSession: false },
      })
    : null;
const file = resolve(process.env.DATA_FILE || 'data/state.json');
let local: State;
let version = 0;
let queue: Promise<any> = Promise.resolve();
async function load() {
  if (db) {
    const { data, error } = await db.from('app_state').select('*').eq('id', 1).single();
    if (error) throw error;
    local = data.payload;
    version = data.version;
  } else {
    try {
      local = JSON.parse(await readFile(file, 'utf8'));
    } catch (e: any) {
      if (e.code !== 'ENOENT') throw e;
      local = seed();
    }
  }
  local.policies = { ...seed().policies, ...local.policies };
}
async function save() {
  if (db) {
    const { data, error } = await db.rpc('save_rentwheels_state', {
      expected_version: version,
      new_payload: local,
    });
    if (error) throw error;
    if (!data) throw Error('Another request changed availability. Refresh and retry.');
  } else {
    await mkdir(resolve(file, '..'), { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify(local, null, 2));
    await rename(file + '.tmp', file);
  }
}
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const task = queue.then(fn);
  queue = task.catch(() => {});
  return task;
}
async function identity(req: any) {
  if (!db) {
    const role = req.headers['x-demo-role'] || 'customer';
    if (!['customer', 'admin', 'fleet_manager', 'driver'].includes(role))
      throw Error('Invalid demo role.');
    return {
      id:
        role === 'customer' ? 'demo-customer' : role === 'driver' ? 'demo-driver' : `demo-${role}`,
      role: role as Role,
    };
  }
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token) throw new HttpException('Please sign in.', 401);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpException('Session expired. Sign in again.', 401);
  const { data: profile, error: pe } = await db
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single();
  if (pe || !profile) throw new HttpException('Account profile missing.', 403);
  return { id: data.user.id, role: profile.role as Role };
}
@Controller('api')
class AppController {
  @Get('health') health() {
    return { ok: true, mode };
  }
  @Get('catalog') catalog(@Req() req: any) {
    return serial(async () => {
      await load();
      const { start, end } = req.query;
      return {
        mode,
        policies: local.policies,
        vehicles: local.vehicles
          .filter((v) => v.active)
          .map((v) => ({
            ...v,
            serviceDue: due(v),
            available: start && end ? available(local, v, start, end) : !due(v),
          })),
      };
    });
  }
  @Post('quote') pricing(@Body() p: any) {
    return serial(async () => {
      try {
        await load();
        const v = local.vehicles.find((v) => v.id === p.vehicleId);
        if (!v) throw Error('Vehicle not found.');
        return quote(local, v, p.start, p.end, !!p.driver, p.extras || []);
      } catch (e: any) {
        throw new HttpException(e.message, 400);
      }
    });
  }
  @Get('workspace') workspace(@Req() req: any) {
    return serial(async () => {
      const u = await identity(req);
      await load();
      const staff = ['admin', 'fleet_manager'].includes(u.role);
      let drivers = [{ id: 'demo-driver', name: 'Ali Raza', role: 'driver' }];
      let users: any[] = [];
      if (db && u.role === 'admin') {
        const result = await db.from('profiles').select('id,name,role');
        if (result.error) throw new HttpException('Unable to load team.', 500);
        users = result.data || [];
        drivers = users.filter((x) => x.role === 'driver');
      }
      const bookings = local.bookings
        .filter(
          (b) =>
            staff ||
            (u.role === 'driver' && b.driverId === u.id) ||
            (u.role === 'customer' && b.userId === u.id),
        )
        .map((b) =>
          u.role === 'driver'
            ? {
                id: b.id,
                vehicleId: b.vehicleId,
                start: b.start,
                end: b.end,
                status: b.status,
                driver: true,
              }
            : b,
        );
      return {
        mode,
        role: u.role,
        userId: u.id,
        vehicles: local.vehicles,
        bookings,
        maintenance: staff ? local.maintenance : [],
        policies: local.policies,
        drivers: u.role === 'admin' ? drivers : [],
        users,
        notifications: local.notifications.filter((n) => n.userId === u.id),
        reminders: bookings
          .filter(
            (b) =>
              ['confirmed', 'active'].includes(b.status) &&
              Date.parse(b.end) - Date.now() > 0 &&
              Date.parse(b.end) - Date.now() <= 86400000,
          )
          .map((b) => ({ id: b.id, message: `Return reminder: your rental is due ${b.end}` })),
      };
    });
  }
  @Post('action') action(@Req() req: any, @Body() body: any) {
    return serial(async () => {
      try {
        const u = await identity(req);
        await load();
        if (
          !body ||
          typeof body.action !== 'string' ||
          typeof body.payload !== 'object' ||
          !body.payload
        )
          throw Error('Invalid request.');
        if (body.action === 'assign' && db) {
          const { data } = await db
            .from('profiles')
            .select('role')
            .eq('id', body.payload.driverId)
            .single();
          if (data?.role !== 'driver') throw Error('Invalid driver.');
        }
        if (
          body.action === 'service' &&
          typeof body.payload.reset !== 'undefined' &&
          !['yes', 'no', true, false].includes(body.payload.reset)
        )
          throw Error('Invalid service interval option.');
        const result = new BookingFacade().execute(local, body.action, body.payload, u.role, u.id);
        await save();
        return { ok: true, result };
      } catch (e: any) {
        if (e instanceof HttpException) throw e;
        throw new HttpException(e.message || 'Request failed', 400);
      }
    });
  }
  @Post('role') changeRole(@Req() req: any, @Body() p: any) {
    return serial(async () => {
      const u = await identity(req);
      if (u.role !== 'admin') throw new HttpException('Administrator access required.', 403);
      if (!db) throw new HttpException('Demo roles are switched in the header.', 400);
      if (!['customer', 'admin', 'fleet_manager', 'driver'].includes(p.role) || p.id === u.id)
        throw new HttpException('Invalid role or self-change.', 400);
      const { error } = await db.from('profiles').update({ role: p.role }).eq('id', p.id);
      if (error) throw new HttpException(error.message, 400);
      return { ok: true };
    });
  }
}
@Module({ controllers: [AppController] })
class AppModule {}
const app = await NestFactory.create(AppModule);
app.getHttpAdapter().getInstance().disable('x-powered-by');
app.use((_req: unknown, res: any, next: () => void) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.enableCors({
  origin: process.env.WEB_ORIGIN || 'http://localhost:5173',
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Demo-Role'],
});
await load();
await app.listen(Number(process.env.PORT || 3001), '127.0.0.1');
