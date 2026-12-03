import { InternalServerErrorException } from "@nestjs/common";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

function getEncryptionKey(value: string | undefined) {
  if (!value || !/^[\da-f]{64}$/i.test(value)) {
    throw new InternalServerErrorException(
      "INTEGRATION_ENCRYPTION_KEY must be configured as 64 hexadecimal characters.",
    );
  }
  return Buffer.from(value, "hex");
}

export function encryptIntegrationSecret(
  plaintext: string,
  keyValue: string | undefined,
) {
  const key = getEncryptionKey(keyValue);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(".");
}

export function decryptIntegrationSecret(
  encrypted: string,
  keyValue: string | undefined,
) {
  const key = getEncryptionKey(keyValue);
  const [version, ivValue, tagValue, ciphertextValue] = encrypted.split(".");
  if (
    version !== "v1" ||
    !ivValue ||
    !tagValue ||
    !ciphertextValue ||
    encrypted.split(".").length !== 4
  ) {
    throw new InternalServerErrorException(
      "Stored integration secret has an invalid format.",
    );
  }

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivValue, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tagValue, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextValue, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new InternalServerErrorException(
      "Stored integration secret could not be decrypted.",
    );
  }
}
