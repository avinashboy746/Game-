import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

export interface ReleasePayload {
  version: string;
  size: string;
  releaseDate: string;
  minAndroid: string;
  apkUrl: string;
  changelog: string;
  packageId: string;
  source: 'env' | 'static-file' | 'runtime-override' | 'default';
}

function getDefaultRelease(): ReleasePayload {
  const staticApkPath = path.resolve(process.cwd(), 'public', 'releases', 'DARK-3D.apk');
  const hasStaticApk = fs.existsSync(staticApkPath);
  const envUrl = (process.env.DARK3D_APK_URL || '').trim();

  return {
    version: process.env.DARK3D_VERSION || 'v3.0.0',
    size: process.env.DARK3D_APK_SIZE || '28.4 MB',
    releaseDate: process.env.DARK3D_RELEASE_DATE || '2026-12-10',
    minAndroid: process.env.DARK3D_MIN_ANDROID || 'Android 8.0+ · 2 GB RAM',
    apkUrl: envUrl || (hasStaticApk ? '/releases/DARK-3D.apk' : ''),
    changelog:
      process.env.DARK3D_CHANGELOG ||
      '2GB RAM Lite Optimization + FPS Lock, Motorbikes & Superbikes, 6 Firearms with Aim/Reload, Enterable Loot Houses, Sunny Daytime City, Smartphone with 24 Cheats, and 1-Click Android App Install.',
    packageId: 'com.dark3d.openworld',
    source: envUrl ? 'env' : hasStaticApk ? 'static-file' : 'default',
  };
}

let runtimeOverride: Partial<ReleasePayload> | null = null;

function sendJson(res: ServerResponse, statusCode: number, body: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<string> {
  return await new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const base = getDefaultRelease();
    const merged: ReleasePayload = runtimeOverride
      ? { ...base, ...runtimeOverride, source: 'runtime-override' }
      : base;
    return sendJson(res, 200, merged);
  }

  if (method === 'POST') {
    try {
      const raw = await readBody(req);
      const parsed = JSON.parse(raw || '{}') as Partial<ReleasePayload> & { adminSecret?: string };
      const requiredSecret = (process.env.ADMIN_SECRET || '').trim();
      if (requiredSecret) {
        const headerSecret = String(req.headers['x-admin-secret'] || '').trim();
        const providedSecret = headerSecret || (parsed.adminSecret || '').trim();
        if (providedSecret !== requiredSecret) {
          return sendJson(res, 401, { error: 'Unauthorized admin secret' });
        }
      }

      if (
        parsed.apkUrl &&
        !/^https?:\/\//i.test(parsed.apkUrl) &&
        !parsed.apkUrl.startsWith('/releases/')
      ) {
        return sendJson(res, 400, {
          error: 'apkUrl must start with https://, http://, or /releases/',
        });
      }

      runtimeOverride = {
        version: typeof parsed.version === 'string' && parsed.version.trim() ? parsed.version.trim() : undefined,
        size: typeof parsed.size === 'string' && parsed.size.trim() ? parsed.size.trim() : undefined,
        releaseDate:
          typeof parsed.releaseDate === 'string' && parsed.releaseDate.trim()
            ? parsed.releaseDate.trim()
            : undefined,
        minAndroid:
          typeof parsed.minAndroid === 'string' && parsed.minAndroid.trim()
            ? parsed.minAndroid.trim()
            : undefined,
        apkUrl: typeof parsed.apkUrl === 'string' ? parsed.apkUrl.trim() : undefined,
        changelog:
          typeof parsed.changelog === 'string' && parsed.changelog.trim()
            ? parsed.changelog.trim()
            : undefined,
      };

      const cleaned = Object.fromEntries(
        Object.entries(runtimeOverride).filter(([, v]) => v !== undefined),
      ) as Partial<ReleasePayload>;
      runtimeOverride = cleaned;

      const merged: ReleasePayload = {
        ...getDefaultRelease(),
        ...cleaned,
        source: 'runtime-override',
      };
      return sendJson(res, 200, merged);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON payload' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return sendJson(res, 405, { error: 'Method not allowed' });
}
