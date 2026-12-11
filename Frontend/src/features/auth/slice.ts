import { createSlice, isAnyOf } from "@reduxjs/toolkit";
import { beginRequest, createApiThunk, failRequest, finishRequest, requestState, toApiProblem } from "../../lib/api/async-state";
import * as api from "./api";
import type { AuthResponse, DemoRole, LoginInput, MfaVerifyInput, PublicUser, RegisterInput } from "./types";

export const loadProfile = createApiThunk<PublicUser | null>("auth/loadProfile", async (_, { rejectWithValue }) => {
  try {
    return (await api.getMe()).user;
  } catch (error) {
    const problem = toApiProblem(error);
    return problem.status === 401 ? null : rejectWithValue(problem);
  }
});

// The form credentials are captured in a one-use closure, not placed on a
// Redux action or in state. The lifecycle action carries only the callback
// in meta.arg (ignored by RTK's default serializability check).
//
// A sign-in may resolve two ways: an established session, or an MFA challenge
// the caller must satisfy through verifyMfa. This is a flat shape (not a
// discriminated union) because strict mode is off in this project, so TS will
// not narrow a boolean discriminant — a flat optional keeps the form branching
// on `mfaRequired` without fighting the checker.
export type AuthenticateResult = {
  mfaRequired: boolean;
  user?: PublicUser;
  challengeToken?: string;
};

type SubmitCredentials = () => Promise<AuthenticateResult>;
const authenticate = createApiThunk<AuthenticateResult, SubmitCredentials>(
  "auth/authenticate",
  async (submit, { rejectWithValue }) => {
    try {
      return await submit();
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export function signIn(input: LoginInput) {
  return authenticate(async (): Promise<AuthenticateResult> => {
    const result = await api.login(input);
    if (result.mfaRequired) {
      return { mfaRequired: true, challengeToken: result.challengeToken };
    }
    return { mfaRequired: false, user: result.user };
  });
}

export function signUp(input: RegisterInput) {
  return authenticate(async (): Promise<AuthenticateResult> => ({
    mfaRequired: false,
    user: (await api.register(input)).user,
  }));
}

/** One-click sign-in to a pre-seeded demo account for the given role. */
export function signInDemo(role: DemoRole) {
  return authenticate(async (): Promise<AuthenticateResult> => ({
    mfaRequired: false,
    user: (await api.demoLogin(role)).user,
  }));
}

/** Complete an MFA-challenged sign-in with a TOTP or recovery code. */
export function verifyMfa(input: MfaVerifyInput) {
  return authenticate(async (): Promise<AuthenticateResult> => ({
    mfaRequired: false,
    user: (await api.verifyMfa(input)).user,
  }));
}

export const signOut = createApiThunk<null>("auth/signOut", async (_, { rejectWithValue }) => {
  try { await api.logout(); return null; }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

// MFA enrollment for a signed-in user.
export const beginMfaSetup = createApiThunk<string>("auth/mfaSetup", async (_, { rejectWithValue }) => {
  try { return (await api.setupMfa()).secret; }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

export const confirmMfaEnable = createApiThunk<{ recoveryCodes: string[] }, string>(
  "auth/mfaEnable",
  async (code, { rejectWithValue }) => {
    try { return await api.enableMfa(code); }
    catch (error) { return rejectWithValue(toApiProblem(error)); }
  },
);

export const turnOffMfa = createApiThunk<{ mfaEnabled: boolean }, string>(
  "auth/mfaDisable",
  async (password, { rejectWithValue }) => {
    try { return await api.disableMfa(password); }
    catch (error) { return rejectWithValue(toApiProblem(error)); }
  },
);

const authSlice = createSlice({
  name: "auth",
  initialState: requestState<PublicUser | null>(null),
  reducers: {},
  extraReducers: (builder) => {
    builder
      // addCase must be registered before any addMatcher (RTK restriction).
      .addCase(authenticate.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        // An MFA challenge is an expected sign-in outcome, not an established
        // session: keep any prior profile and clear the in-flight marker so the
        // form can render the code prompt.
        state.status = "idle";
        state.requestId = null;
        if (!action.payload.mfaRequired && action.payload.user) {
          state.data = action.payload.user;
          state.error = null;
        }
      })
      .addMatcher(isAnyOf(loadProfile.pending, authenticate.pending, signOut.pending), (state, action) => {
        beginRequest(state, action.meta.requestId);
      })
      .addMatcher(
        isAnyOf(loadProfile.fulfilled, signOut.fulfilled),
        (state, action) => {
          finishRequest<PublicUser | null>(state, action.meta.requestId, action.payload);
        },
      )
      .addMatcher(isAnyOf(loadProfile.rejected, authenticate.rejected, signOut.rejected), (state, action) => {
        failRequest(state, action.meta.requestId, action.payload, action.meta.aborted);
      });
  },
});

export default authSlice.reducer;