export async function preflightAttachments({ internal, uploadPolicy }, metadata) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata))
    throw Object.assign(new Error('Expected attachment metadata.'), { status: 400 });
  const { files, textParts } = metadata;
  if (Object.keys(metadata).some(key => !['files', 'textParts'].includes(key)))
    throw Object.assign(new Error('Expected attachment metadata only.'), { status: 400 });
  if (!Array.isArray(files) || ![0, 1].includes(textParts) || files.some(file =>
    !file || typeof file.filename !== 'string' || typeof file.mediaType !== 'string' ||
    !Number.isSafeInteger(file.size) || file.size < 0 || Object.keys(file).some(key => !['filename', 'mediaType', 'size'].includes(key))
  )) throw Object.assign(new Error('Expected attachment metadata.'), { status: 400 });
  const [{ MAX_MESSAGE_PARTS }, policyHelpers] = await Promise.all([
    internal('shared/message-content.js'),
    internal('channel/upload-policy.js'),
  ]);
  if (files.length + textParts > MAX_MESSAGE_PARTS)
    throw Object.assign(new Error('Too many files. Attach up to ' + (MAX_MESSAGE_PARTS - textParts) + ' files.'), { status: 400 });
  const snapshot = await uploadPolicy();
  if (snapshot === undefined) return { accepted: true, deferred: true };
  const policy = policyHelpers.mergeUploadPolicy(snapshot);
  for (const file of files) {
    const violation = !policyHelpers.isMediaTypeAllowed(file.mediaType, policy)
      ? { kind: 'disallowed-media-type', filename: file.filename, mediaType: file.mediaType, allowedMediaTypes: policy === 'disabled' || policy.allowedMediaTypes === '*' ? [] : policy.allowedMediaTypes }
      : file.size > policy.maxBytes
        ? { kind: 'too-large', filename: file.filename, mediaType: file.mediaType, byteLength: file.size, limit: policy.maxBytes }
        : null;
    if (violation) throw Object.assign(new Error(policyHelpers.formatUploadPolicyViolation(violation)), { status: violation.kind === 'too-large' ? 413 : 415 });
  }
  return { accepted: true };
}
