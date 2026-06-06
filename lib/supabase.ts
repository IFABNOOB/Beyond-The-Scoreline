const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseFeatureFlag = process.env.NEXT_PUBLIC_ENABLE_SUPABASE_SYNC;
const supabasePackageName = "@supabase/supabase-js";

export const isSupabaseSyncEnabled = supabaseFeatureFlag === "1";
export const isSupabaseConfigured = Boolean(
  isSupabaseSyncEnabled && supabaseUrl && supabaseAnonKey
);

export interface SupabaseUser {
  email?: string | null;
}

interface SupabaseAuthResult<TData> {
  data: TData;
  error: unknown;
}

interface SupabaseAuthClient {
  getUser(): Promise<SupabaseAuthResult<{ user: SupabaseUser | null }>>;
  signInWithPassword(credentials: {
    email: string;
    password: string;
  }): Promise<SupabaseAuthResult<{ user: SupabaseUser | null }>>;
  signUp(credentials: {
    email: string;
    password: string;
  }): Promise<SupabaseAuthResult<{ session?: { user?: SupabaseUser } | null }>>;
  signOut(): Promise<{ error: unknown }>;
}

interface SupabaseQueryResult {
  data: unknown;
  error: unknown;
  count?: number | null;
}

interface SupabaseQueryBuilder extends PromiseLike<SupabaseQueryResult> {
  delete(): SupabaseQueryBuilder;
  eq(column: string, value: string | number): SupabaseQueryBuilder;
  insert(values: unknown): SupabaseQueryBuilder;
  order(column: string, options?: { ascending?: boolean }): SupabaseQueryBuilder;
  select(
    columns?: string,
    options?: { count?: "exact"; head?: boolean }
  ): SupabaseQueryBuilder;
  single(): SupabaseQueryBuilder;
  update(values: unknown): SupabaseQueryBuilder;
}

export interface SupabaseClient {
  auth: SupabaseAuthClient;
  from(table: string): SupabaseQueryBuilder;
}

interface SupabaseSdkModule {
  createClient(url: string, anonKey: string): SupabaseClient;
}

export async function getSupabaseClient() {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const supabaseSdk = await loadOptionalSupabaseSdk();

  if (!supabaseSdk) {
    throw new Error(
      "Supabase sync is enabled, but @supabase/supabase-js is not installed."
    );
  }

  return supabaseSdk.createClient(supabaseUrl, supabaseAnonKey);
}

async function loadOptionalSupabaseSdk() {
  try {
    return (await import(supabasePackageName)) as SupabaseSdkModule;
  } catch {
    return null;
  }
}
