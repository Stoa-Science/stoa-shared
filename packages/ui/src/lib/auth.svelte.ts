// packages/ui/src/lib/auth.svelte.ts
import { PROFILE_SELECT_COLUMNS, type Profile } from "@stoa/types";

/** OAuth providers on the sign-in screen. ORCID is the only researcher promotion path. */
export type StoaOAuthProvider = "custom:orcid" | "github" | "google" | "azure";

/** Same union the web and desktop sign-in screens already import. */
export type SignInProvider = StoaOAuthProvider;

function oauthScopes(provider: StoaOAuthProvider): string | undefined {
  if (provider === "custom:orcid") return "openid";
  if (provider === "azure") return "openid email profile";
  return undefined;
}

const ALLOWED_OTP_TYPES = new Set([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export interface AuthSessionLike {
  user: {
    id: string;
    email?: string;
    new_email?: string;
  };
}

export interface SupabaseAuthLike<TSession extends AuthSessionLike> {
  auth: {
    getSession(): Promise<{ data: { session: TSession | null } }>;
    onAuthStateChange(
      callback: (event: string, session: TSession | null) => void,
    ): {
      data: { subscription: { unsubscribe(): void } };
    };
    signInWithOAuth(credentials: {
      provider: string;
      options?: {
        redirectTo?: string;
        scopes?: string;
        skipBrowserRedirect?: boolean;
      };
    }): Promise<{ data?: { url?: string | null }; error: Error | null }>;
    linkIdentity?(credentials: {
      provider: string;
      options?: {
        redirectTo?: string;
        scopes?: string;
      };
    }): Promise<{ error: Error | null }>;
    signInWithOtp(credentials: {
      email: string;
      options?: { emailRedirectTo?: string };
    }): Promise<{ error: Error | null }>;
    updateUser?(
      attributes: { email?: string },
      options?: { emailRedirectTo?: string },
    ): Promise<{
      data?: {
        user?: { id: string; email?: string; new_email?: string } | null;
      };
      error: (Error & { code?: string; status?: number }) | null;
    }>;
    exchangeCodeForSession(
      code: string,
      options?: { flowId?: string },
    ): Promise<{ error: Error | null }>;
    verifyOtp(params: {
      token_hash: string;
      type: string;
    }): Promise<{ error: Error | null }>;
    signOut(): Promise<unknown>;
  };
  rpc(
    fn: string,
  ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
  from(table: string): {
    select(columns: string): {
      eq(
        column: string,
        value: string,
      ): {
        maybeSingle(): PromiseLike<{
          data: Profile | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
}

function defaultCallbackUrl(): string {
  if (typeof location === "undefined") throw new Error("missing-redirect-url");
  return `${location.origin}/auth/callback`;
}

function isProfileLike(value: unknown): value is Profile {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === "string" && typeof candidate.role === "string";
}

/**
 * Shared reactive session & researcher profile store for the web SPA and desktop shell.
 * Skips redundant INITIAL_SESSION profile reloads and discards stale out-of-order responses.
 */
export class SharedAuthStore<TSession extends AuthSessionLike> {
  session = $state<TSession | null>(null);
  profile = $state<Profile | null>(null);
  ready = $state(false);
  readonly configured: boolean;
  private readonly client: SupabaseAuthLike<TSession> | null;
  private started = false;
  private loadGeneration = 0;
  private lastCompletedCode: string | null = null;

  constructor(client: SupabaseAuthLike<TSession> | null, configured: boolean) {
    this.client = client;
    this.configured = configured;
  }

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    if (!this.client) {
      this.ready = true;
      return;
    }
    let receivedEvent = false;
    this.client.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      receivedEvent = true;
      this.session = session;
      void this.loadProfile();
    });
    const { data } = await this.client.auth.getSession();
    if (!receivedEvent) {
      this.session = data.session;
      await this.loadProfile();
    }
    this.ready = true;
  }

  async loadProfile(): Promise<void> {
    const generation = ++this.loadGeneration;
    const currentSession = this.session;
    if (!this.client || !currentSession) {
      this.profile = null;
      return;
    }
    const userId = currentSession.user.id;
    const { data: synced, error: syncError } =
      await this.client.rpc("sync_my_orcid");
    if (syncError) console.error(syncError.message);
    if (generation !== this.loadGeneration || this.session?.user.id !== userId)
      return;
    if (isProfileLike(synced)) {
      this.profile = synced;
      return;
    }
    const { data, error } = await this.client
      .from("users")
      .select(PROFILE_SELECT_COLUMNS)
      .eq("id", userId)
      .maybeSingle();
    if (error) console.error(error.message);
    if (generation !== this.loadGeneration || this.session?.user.id !== userId)
      return;
    this.profile = data;
  }

  async signInWithProvider(provider: StoaOAuthProvider): Promise<void> {
    if (!this.client) throw new Error("missing-supabase");
    const { error } = await this.client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: defaultCallbackUrl(),
        scopes: oauthScopes(provider),
        skipBrowserRedirect: false,
      },
    });
    if (error) throw error;
  }

  /**
   * Start a PKCE OAuth flow without navigating the current window.
   * Used by the desktop shell so authentication runs in the system browser (RFC 8252).
   */
  async beginOAuthSignIn(
    provider: StoaOAuthProvider,
    redirectTo: string,
  ): Promise<string> {
    if (!this.client) throw new Error("missing-supabase");
    this.loadGeneration += 1;
    const { data, error } = await this.client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        scopes: oauthScopes(provider),
        skipBrowserRedirect: true,
      },
    });
    if (error) throw error;
    const url = data?.url?.trim();
    if (!url) throw new Error("missing-oauth-url");
    return url;
  }

  async linkOrcid(): Promise<void> {
    if (!this.client || !this.client.auth.linkIdentity)
      throw new Error("missing-supabase");
    const { error } = await this.client.auth.linkIdentity({
      provider: "custom:orcid",
      options: {
        redirectTo: defaultCallbackUrl(),
        scopes: "openid",
      },
    });
    if (error) throw error;
  }

  async sendEmailLink(email: string, redirectTo?: string): Promise<void> {
    if (!this.client) throw new Error("missing-supabase");
    const trimmed = email.trim();
    if (!trimmed) throw new Error("missing-email");
    const { error } = await this.client.auth.signInWithOtp({
      email: trimmed,
      options: { emailRedirectTo: redirectTo ?? defaultCallbackUrl() },
    });
    if (error) throw error;
  }

  async updateEmail(
    email: string,
    redirectTo?: string,
  ): Promise<"updated" | "confirm_sent"> {
    if (!this.client || !this.client.auth.updateUser)
      throw new Error("missing-supabase");
    const trimmed = email.trim();
    if (!trimmed) throw new Error("missing-email");
    const generation = this.loadGeneration;
    const userId = this.session?.user.id ?? null;
    const { data, error } = await this.client.auth.updateUser(
      { email: trimmed },
      { emailRedirectTo: redirectTo ?? defaultCallbackUrl() },
    );
    if (error) throw error;
    const pending = data?.user?.new_email?.trim();
    if (pending) return "confirm_sent";
    const confirmed = data?.user?.email?.trim().toLowerCase();
    if (confirmed && confirmed === trimmed.toLowerCase()) {
      const { data: sessionData } = await this.client.auth.getSession();
      if (
        generation === this.loadGeneration &&
        (!userId || this.session?.user.id === userId)
      ) {
        this.session = sessionData.session;
      }
      return "updated";
    }
    return "confirm_sent";
  }

  async completeCallback(url: {
    searchParams: { get(name: string): string | null };
    hash?: string;
  }): Promise<void> {
    if (!this.client) throw new Error("missing-supabase");
    const hashParams = url.hash
      ? new URLSearchParams(url.hash.replace(/^#/, ""))
      : null;
    const oauthError =
      url.searchParams.get("error_description") ??
      url.searchParams.get("error") ??
      hashParams?.get("error_description") ??
      hashParams?.get("error");
    if (oauthError) throw new Error(oauthError);
    const code = url.searchParams.get("code");
    if (code) {
      if (this.lastCompletedCode === code && this.session) return;
      const flowId = url.searchParams.get("sb_flow_id");
      const { error } = flowId
        ? await this.client.auth.exchangeCodeForSession(code, { flowId })
        : await this.client.auth.exchangeCodeForSession(code);
      if (error) throw error;
      this.lastCompletedCode = code;
      return;
    }
    const tokenHash = url.searchParams.get("token_hash");
    const type = url.searchParams.get("type");
    if (!tokenHash) return;
    if (!type || !ALLOWED_OTP_TYPES.has(type)) {
      throw new Error("invalid-otp-type");
    }
    const { error } = await this.client.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    if (!this.client) return;
    await this.client.auth.signOut();
    this.loadGeneration += 1;
    this.lastCompletedCode = null;
    this.session = null;
    this.profile = null;
  }
}
