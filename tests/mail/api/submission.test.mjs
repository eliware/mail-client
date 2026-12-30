import { expect, test } from "@jest/globals";
import node from "../../../src/index.mjs";
import browser from "../../../src/index.browser.mjs";
import { fixture, envelope } from "../../../test-fixtures/mailbox.mjs";

const id = "12345678901234567890";
for (const [name, entry] of Object.entries({ node, browser })) {
  test(name + " rejects every guarded send before transport", async () => {
    const { client, fetchImpl } = fixture(entry, () => envelope({}));
    const fields = { replyToMessageId: id, idempotencyKey: "test", text: "fixture" };
    const blocked = { status: 501, code: "unsupported_action" };
    for (const guard of [
      { once: true },
      { once: false },
      { confirmationToken: "fixture" },
      { confirmationToken: "" },
    ]) {
      const body = { ...fields, ...guard };
      const form = new FormData();
      form.append("attachment", new Blob(["fixture"]), "example.txt");
      for (const [key, value] of Object.entries(body)) form.append(key, String(value));
      await expect(client.reply(id, body)).rejects.toMatchObject(blocked);
      await expect(client.replyMultipart(id, form)).rejects.toMatchObject(blocked);
      await expect(client.send(body)).rejects.toMatchObject(blocked);
      await expect(client.sendMultipart(form)).rejects.toMatchObject(blocked);
      await expect(client.send({ toJSON: () => body })).rejects.toMatchObject(blocked);
    }
    for (const field of ["replyToMessageId", "forwardMessageId"]) {
      expect(() => client.send({ [field]: 42 })).toThrow(TypeError);
    }
    for (const input of [
      new FormData(),
      JSON.stringify({ once: true }),
      [],
      { toJSON: () => null },
    ]) {
      expect(() => client.send(input)).toThrow(TypeError);
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  test(
    name + " snapshots unguarded JSON and multipart requests before token retrieval",
    async () => {
      const { client, fetchImpl } = fixture(entry, () => envelope({}));
      const body = { replyToMessageId: id, text: "fixture" };
      const pending = client.send(body);
      body.once = true;
      await pending;
      const form = new FormData();
      form.append("replyToMessageId", id);
      form.append("text", "fixture");
      const upload = client.sendMultipart(form);
      form.append("confirmationToken", "late");
      await upload;
      const [json, multipart] = fetchImpl.mock.calls;
      expect(JSON.parse(json[1].body)).toEqual({ replyToMessageId: id, text: "fixture" });
      expect(Object.fromEntries(multipart[1].body)).toEqual({
        replyToMessageId: id,
        text: "fixture",
      });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    },
  );
}
