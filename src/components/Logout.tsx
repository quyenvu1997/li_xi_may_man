'use client';
import { api } from '@/lib/api';

export const Logout = () => (
  <button className="link" onClick={() => api('POST', '/api/auth/logout').finally(() => location.assign('/'))}>Đăng xuất</button>
);
