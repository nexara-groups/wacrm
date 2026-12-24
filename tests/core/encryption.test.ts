import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "../../src/infrastructure/crypto/token-encryption";

const KEY = "0000000000000000000000000000000000000000000000000000000000000000";

describe("AES-256-GCM encryption", () => {
  it("round-trips a WhatsApp access token", async () => {
    const encrypted = await encryptSecret("EAAB-test-token", KEY);
    expect(encrypted.split(":")).toHaveLength(3);
    await expect(decryptSecret(encrypted, KEY)).resolves.toBe("EAAB-test-token");
  });

  it("fails closed when the ciphertext is tampered with", async () => {
    const encrypted = await encryptSecret("EAAB-test-token", KEY);
    const [iv, ct, tag] = encrypted.split(":");
    const tampered = `${iv}:${ct}:${tag?.replace(/.$/, tag.endsWith("0") ? "1" : "0")}`;
    await expect(decryptSecret(tampered, KEY)).rejects.toBeTruthy();
  });
});
