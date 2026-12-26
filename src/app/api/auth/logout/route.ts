import { route } from '@/lib/http';
import { signOut } from '@/lib/session';

export const POST = route(signOut);
