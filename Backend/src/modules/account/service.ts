import { prisma } from "../../lib/prisma.js";
import { publicUser, type PublicUser } from "../auth/service.js";
import type { AddressUpsertInput, UpdateProfileInput } from "./schemas.js";

export type { PublicUser } from "../auth/service.js";

export type AddressDto = {
  id: string;
  fullName: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string | null;
};

function toAddressDto(address: {
  id: string;
  fullName: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string | null;
}): AddressDto {
  return {
    id: address.id,
    fullName: address.fullName,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
    phone: address.phone,
  };
}

/**
 * Update firstName/lastName only on the user. Email is never changed here;
 * the strict schema prevents it from ever reaching this service.
 */
export async function updateProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<PublicUser> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
    },
  });
  return publicUser(user);
}

/** List the customer's shipping addresses, newest first. */
export async function listAddresses(userId: string): Promise<AddressDto[]> {
  const addresses = await prisma.address.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return addresses.map(toAddressDto);
}

/**
 * One shipping address per user: update the existing row or create a new one.
 *
 * The read-then-write runs inside a single transaction so a concurrent
 * double-save cannot have both calls see no row and each create one. Note the
 * Address table has no unique constraint on userId yet; a unique index plus
 * an upsert would be the fully race-proof fix (needs a migration).
 */
export async function upsertAddress(
  userId: string,
  input: AddressUpsertInput,
): Promise<AddressDto> {
  const address = await prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { userId } });

    return existing
      ? tx.address.update({
          where: { id: existing.id },
          data: {
            fullName: input.fullName,
            line1: input.line1,
            line2: input.line2,
            city: input.city,
            state: input.state,
            postalCode: input.postalCode,
            country: input.country,
            phone: input.phone,
          },
        })
      : tx.address.create({
          data: {
            userId,
            fullName: input.fullName,
            line1: input.line1,
            line2: input.line2,
            city: input.city,
            state: input.state,
            postalCode: input.postalCode,
            country: input.country,
            phone: input.phone,
          },
        });
  });

  return toAddressDto(address);
}
