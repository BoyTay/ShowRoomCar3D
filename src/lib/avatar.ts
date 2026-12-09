/** Avatar files the `avatars` bucket accepts (it enforces the same list and 2 MB). */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export const AVATAR_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type AvatarExtension = (typeof AVATAR_TYPES)[keyof typeof AVATAR_TYPES];

export const AVATAR_EXTENSIONS = Object.values(
  AVATAR_TYPES,
) as AvatarExtension[];

/** Storage path of a user's avatar: avatars/{uid}/avatar.<ext>. */
export const avatarPath = (userId: string, ext: AvatarExtension) =>
  `${userId}/avatar.${ext}`;
