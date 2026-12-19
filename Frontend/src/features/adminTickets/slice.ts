import { createSlice } from "@reduxjs/toolkit";
import {
  beginRequest,
  createApiThunk,
  failRequest,
  finishRequest,
  requestState,
  toApiProblem,
} from "../../lib/api/async-state";
import { signOut } from "../auth/slice";
import * as api from "./api";
import type {
  AdminTicketDetailDto,
  AdminTicketPageDto,
  AdminTicketQuery,
  AdminTicketStatus,
} from "./types";

export const loadTickets = createApiThunk<AdminTicketPageDto, AdminTicketQuery>(
  "adminTickets/load",
  async (query, { rejectWithValue }) => {
    try {
      return await api.listAllTickets(query);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const loadTicket = createApiThunk<AdminTicketDetailDto, string>(
  "adminTickets/detail",
  async (id, { rejectWithValue }) => {
    try {
      return await api.getTicket(id);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const replyTicket = createApiThunk<
  AdminTicketDetailDto,
  { id: string; body: string }
>(
  "adminTickets/reply",
  async ({ id, body }, { rejectWithValue }) => {
    try {
      return await api.replyToTicket(id, body);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const transitionTicket = createApiThunk<
  AdminTicketDetailDto,
  { id: string; to: AdminTicketStatus; reason: string }
>(
  "adminTickets/transition",
  async ({ id, to, reason }, { rejectWithValue }) => {
    try {
      return await api.transitionTicket(id, { to, reason });
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

const initialState = () => ({
  list: requestState<AdminTicketPageDto | null>(null),
  detail: requestState<AdminTicketDetailDto | null>(null),
  mutation: requestState<null>(null),
});

const authenticationSucceeded = "auth/authenticate/fulfilled";

const adminTicketsSlice = createSlice({
  name: "adminTickets",
  initialState: initialState(),
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadTickets.pending, (state, { meta }) =>
        beginRequest(state.list, meta.requestId),
      )
      .addCase(loadTickets.fulfilled, (state, { meta, payload }) => {
        finishRequest<AdminTicketPageDto | null>(state.list, meta.requestId, payload);
      })
      .addCase(loadTickets.rejected, (state, { meta, payload }) => {
        failRequest(state.list, meta.requestId, payload, meta.aborted);
      })
      .addCase(loadTicket.pending, (state, { meta }) => {
        // Drop a stale detail when switching to a different ticket.
        if (state.detail.data?.id !== meta.arg) {
          state.detail.data = null;
        }
        beginRequest(state.detail, meta.requestId);
      })
      .addCase(loadTicket.fulfilled, (state, { meta, payload }) => {
        finishRequest<AdminTicketDetailDto | null>(state.detail, meta.requestId, payload);
      })
      .addCase(loadTicket.rejected, (state, { meta, payload }) => {
        failRequest(state.detail, meta.requestId, payload, meta.aborted);
      })
      .addCase(replyTicket.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(replyTicket.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;
        finishRequest(state.mutation, meta.requestId, null);
        if (state.detail.data?.id === payload.id && !state.detail.requestId) {
          state.detail.data = payload;
        }
        // A reply can bump updatedAt / status, so refresh the list.
        state.list = requestState<AdminTicketPageDto | null>(null);
      })
      .addCase(replyTicket.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(transitionTicket.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(transitionTicket.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;
        finishRequest(state.mutation, meta.requestId, null);
        if (state.detail.data?.id === payload.id && !state.detail.requestId) {
          state.detail.data = payload;
        }
        state.list = requestState<AdminTicketPageDto | null>(null);
      })
      .addCase(transitionTicket.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(signOut.fulfilled, initialState)
      .addCase(authenticationSucceeded, initialState);
  },
});

export default adminTicketsSlice.reducer;
