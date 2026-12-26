import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { AppError } from './http';
import { currentHost } from './session';

export async function pageHost(): Promise<string> {
  return (await currentHost()) ?? redirect('/');
}
export async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  }
}
