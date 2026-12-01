export async function preflightAttachments(adapter, metadata) {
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
    adapter.internal('shared/message-content.js'),
    adapter.internal('public/channels/upload-policy.js'),
  ]);
  if (files.length + textParts > MAX_MESSAGE_PARTS)
    throw Object.assign(new Error('Eve accepts at most ' + MAX_MESSAGE_PARTS + ' message parts, including text.'), { status: 400 });
  const [{ readActiveDevelopmentRuntimeArtifactsSnapshot }, { loadCompiledManifest }, { createCompiledBindingNamespaceLoader }, { frameworkAgentSourceRegistry }, { normalizeChannelDefinition }] = await Promise.all([
    adapter.internal('internal/nitro/dev-runtime-artifacts.js'),
    adapter.internal('runtime/loaders/manifest.js'),
    adapter.internal('compiler/load-binding-namespace.js'),
    adapter.internal('framework/sources/registry.js'),
    adapter.internal('internal/authored-definition/channel.js'),
  ]);
  const snapshot = readActiveDevelopmentRuntimeArtifactsSnapshot(adapter.project);
  if (!snapshot) throw new Error('Eve upload policy is unavailable. Retry after the runtime is ready.');
  const manifest = await loadCompiledManifest({ compiledArtifactsSource: { kind: 'disk', appRoot: snapshot.runtimeAppRoot } });
  const route = manifest.channelRoutes.effective.find(route => route.method === 'POST' && route.urlPath === '/eve/v1/session');
  if (!route) throw new Error('The agent does not expose the Eve session channel.');
  const load = createCompiledBindingNamespaceLoader({ appRoot: adapter.project, bindings: manifest.bindings, registries: [frameworkAgentSourceRegistry] });
  const namespace = await load(route.sourceId);
  const channel = normalizeChannelDefinition(namespace[route.exportName ?? 'default'], 'Expected the compiled Eve channel.');
  if (!channel.adapter) throw new Error('The selected channel does not expose an Eve upload policy.');
  const policy = policyHelpers.mergeUploadPolicy(channel.adapter?.uploadPolicy);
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
