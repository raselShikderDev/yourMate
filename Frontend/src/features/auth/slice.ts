import { createSlice, isAnyOf } from "@reduxjs/toolkit";
import { beginRequest, createApiThunk, failRequest, finishRequest, requestState, toApiProblem } from "../../lib/api/async-state";
import * as api from "./api";
import type { AuthResponse, LoginInput, PublicUser, RegisterInput } from "./types";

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
type SubmitCredentials = () => Promise<AuthResponse>;

const authenticate = createApiThunk<PublicUser, SubmitCredentials>(
  "auth/authenticate",
  async (submit, { rejectWithValue }) => {
    try { return (await submit()).user; }
    catch (error) { return rejectWithValue(toApiProblem(error)); }
  },
);

export function signIn(input: LoginInput) {
  return authenticate(() => api.login(input));
}

export function signUp(input: RegisterInput) {
  return authenticate(() => api.register(input));
}

export const signOut = createApiThunk<null>("auth/signOut", async (_, { rejectWithValue }) => {
  try { await api.logout(); return null; }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

const authSlice = createSlice({
  name: "auth",
  initialState: requestState<PublicUser | null>(null),
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addMatcher(isAnyOf(loadProfile.pending, authenticate.pending, signOut.pending), (state, action) => {
        beginRequest(state, action.meta.requestId);
      })
      .addMatcher(isAnyOf(loadProfile.fulfilled, authenticate.fulfilled, signOut.fulfilled), (state, action) => {
        finishRequest<PublicUser | null>(state, action.meta.requestId, action.payload);
      })
      .addMatcher(isAnyOf(loadProfile.rejected, authenticate.rejected, signOut.rejected), (state, action) => {
        failRequest(state, action.meta.requestId, action.payload, action.meta.aborted);
      });
  },
});

export default authSlice.reducer;