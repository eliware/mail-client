import { expect, jest, test } from "@jest/globals";
import createMultipart from "../../../../src/mail/api/replies/multipart.mjs";

test("rejects duplicate guard fields before submission", () => {
  const submit = jest.fn();
  const api = createMultipart({ submit, validate: jest.fn() });
  for (const name of ["once", "confirmationToken", "replyToMessageId", "idempotencyKey"]) {
    const data = new FormData();
    data.append(name, "true");
    data.append(name, "true");
    expect(() => api.replyMultipart("1", data)).toThrow("Duplicate field: " + name);
  }
  expect(submit).not.toHaveBeenCalled();
});

test("copies a multipart body and prevents a second submission with the same file", () => {
  const validate = jest.fn(),
    submit = jest.fn();
  const api = createMultipart({ validate, submit });
  const data = new FormData();
  data.set("once", "false");
  data.set("replyToMessageId", "1");
  data.set("idempotencyKey", "new");
  data.set("attachments", new Blob(["fixture"]), "test.txt");
  api.sendMultipart(data);
  expect(validate).toHaveBeenCalledWith("1", "new", false, "1");
  expect(submit.mock.calls[0][1]).not.toBe(data);
  expect(() => api.replyMultipart("1", data)).toThrow("new attachment");
  expect(submit).toHaveBeenCalledTimes(1);
});
