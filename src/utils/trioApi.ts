export const DEFAULT_TRIO_BASE_URL = 'https://telematik.triomobil.com/fleet/v1';

export function normalizeTrioBaseUrl(url?: string): string {
  const trimmed = (url || '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed.includes('api.triomobil.com')) {
    return DEFAULT_TRIO_BASE_URL;
  }
  return trimmed;
}

export interface TrioLatestLocation {
  ts: string;
  vehicle: {
    _id: string;
    licensePlate?: string;
  };
  location: {
    lat: number;
    lon: number;
    address?: string;
  };
  ignition?: 'ON' | 'OFF';
  mileage?: number;
  speed?: number;
}

export async function authenticateTrio(
  baseUrl: string,
  username: string,
  password: string
): Promise<{ ok: boolean; token?: string; detail?: string }> {
  const cleanUser = username.trim();
  const cleanPass = password.trim();
  if (!cleanUser || !cleanPass) {
    return { ok: false, detail: 'Kullanıcı adı ve şifre gerekli.' };
  }
  try {
    const res = await fetch(`${normalizeTrioBaseUrl(baseUrl)}/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: cleanUser, password: cleanPass }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { ok: false, detail: txt || `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { token?: string };
    if (!data?.token) {
      return { ok: false, detail: 'Auth yanıtında token bulunamadı.' };
    }
    return { ok: true, token: data.token };
  } catch (err) {
    return {
      ok: false,
      detail: err instanceof Error ? err.message : 'Trio Mobil sunucusuna ulaşılamadı.',
    };
  }
}

export async function fetchTrioLatestLocations(
  baseUrl: string,
  token: string
): Promise<{ ok: boolean; status: number; items?: TrioLatestLocation[]; detail?: string }> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    return { ok: false, status: 401, detail: 'Authorization token boş.' };
  }
  try {
    const url = `${normalizeTrioBaseUrl(
      baseUrl
    )}/reports/vehicle/locations/latest?_pull=location.address&_perPage=50`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: cleanToken,
      },
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { ok: false, status: res.status, detail: txt || `HTTP ${res.status}` };
    }
    const items = (await res.json()) as TrioLatestLocation[];
    return { ok: true, status: res.status, items: Array.isArray(items) ? items : [] };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      detail: err instanceof Error ? err.message : 'Trio API bağlantı/CORS hatası.',
    };
  }
}

export async function testTrioConnection(params: {
  baseUrl?: string;
  username?: string;
  password?: string;
  apiKey?: string;
}): Promise<{ ok: boolean; token?: string; count?: number; messageTr: string; messageEn: string }> {
  const base = normalizeTrioBaseUrl(params.baseUrl);
  let token = (params.apiKey || '').trim();

  if (params.username?.trim() && params.password?.trim()) {
    const authRes = await authenticateTrio(base, params.username, params.password);
    if (!authRes.ok || !authRes.token) {
      return {
        ok: false,
        messageTr: `Trio Mobil giriş başarısız: ${authRes.detail || 'Kullanıcı adı/şifre hatalı'}`,
        messageEn: `Trio Mobil auth failed: ${authRes.detail}`,
      };
    }
    token = authRes.token;
  }

  if (!token) {
    return {
      ok: false,
      messageTr: 'Lütfen Trio Mobil kullanıcı adı & şifre veya Authorization Token girin.',
      messageEn: 'Please enter Trio Mobil username & password or Authorization Token.',
    };
  }

  const locRes = await fetchTrioLatestLocations(base, token);
  if (!locRes.ok) {
    return {
      ok: false,
      token,
      messageTr: `Bağlantı başarısız (${locRes.status || 'Ağ'}): ${locRes.detail || ''}`,
      messageEn: `Connection failed (${locRes.status}): ${locRes.detail || ''}`,
    };
  }

  const count = locRes.items?.length || 0;
  return {
    ok: true,
    token,
    count,
    messageTr: `Bağlantı başarılı! ${count} aracın canlı konumu alındı.`,
    messageEn: `Connected! Retrieved live locations for ${count} vehicles.`,
  };
}
