function isBinaryFrame(value, isBinary) {
  const data = value?.data;
  return Boolean(
    isBinary ||
    (typeof Blob !== "undefined" && data instanceof Blob) ||
    data instanceof ArrayBuffer ||
    ArrayBuffer.isView(data) ||
    (isBinary !== false && (value instanceof ArrayBuffer || ArrayBuffer.isView(value))),
  );
}

export default isBinaryFrame;
