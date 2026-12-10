export const fixtureInteraction = {
  interactionId: "fixture-approval",
  turnId: "fixture-turn",
  stepIndex: 0,
  status: "open",
  request: {
    kind: "approval",
    title: "Read deployment logs?",
    prompt: "The agent wants to read the deployment logs.",
    display: "confirmation",
    options: [
      { id: "approve", label: "Allow" },
      { id: "deny", label: "Decline" },
    ],
  },
};

export const fixtureMessages = [
  {
    id: "fixture-user",
    role: "user",
    parts: [{ type: "text", text: "Why did the deployment fail?" }],
  },
  {
    id: "fixture-assistant",
    role: "assistant",
    metadata: { status: "streaming" },
    parts: [
      {
        id: "fixture-reasoning",
        type: "reasoning",
        text: "I’ll inspect the recorded deployment output.",
        state: "done",
      },
      {
        type: "tool",
        callId: "fixture-call",
        stepIndex: 0,
        kind: "tool",
        name: "read_logs",
        label: "Read deployment logs",
        state: "approval",
        input: { deployment: "fixture-deploy" },
        interaction: fixtureInteraction,
      },
      {
        id: "fixture-text",
        type: "text",
        text: "I found the deployment. I need your approval to inspect its logs.",
        state: "streaming",
      },
    ],
  },
];

export const fixtureAttachments = {
  image: {
    type: "file",
    filename: "requests.png",
    mediaType: "image/png",
    url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAABwCAIAAACvh2odAAACKklEQVR4nO3dsXFUURBEUYVHJORIAkSCiYGHIUcBPKsR2j/T71Qdv//Ov1pvS2+//7xDjbfHnwD+I0FTRdBUETRVBE0VQVNF0FQRNFUETRVBU0XQVBE0VQRNFUFTRdBUETRVBE0VQVNF0FQRNFUETRVBU0XQBL59//XPXvOEgiYgaKoImiqCpoqgqSJoqpQH/ePnX67ymaDTrQeC5jbl39DcRtBUETRf6PV5CZovJOiToBcT9EnQiwn6JOjFBH0S9GKCPgl6MUGfBL2YoE+CXkzQJ0EvJuiToBcT9EnQiwn6JOjFBH0S9GKCPgl6MUGfan+C9ZnTP/7wYz/jKxcfCHqy+d8lGz/j/KsKWtCjF1OCFvToxZSgBT16MSVoQY9eTAl68cu+YTEl6MUv+4bFlKAXv+wbFlOCXvyyb1hMCXrxy75hMfWioG84vUVBV53eoqCrTm9R0FWntyjoqtNbFHTV6S0Kuur0FgVddXqL64Oe+dMdix2LDwQ9+S/bYsdiStAWRy+mBG1x9GJK0BZHL6YEbXH0YkrQFkcvpgRtcfRiStAWRy+mBG1x9GJK0BZHL6YEbXH0YkrQFkcvpgRtcfRiStAWRy+mBG1x9GJK0BZHL6YEbXH0YkrQFkcvpgRtcfRiqvbfurHdA0HDNIKmiqCpImiqCJoqgqaKoKkiaKoImiqCpoqgqSJoqgiaKoKmiqCpImiqCJoqgqaKoKkiaKoImiqCpoqgqfIB50yYnpNAnngAAAAASUVORK5CYII=",
  },
  pdf: {
    type: "file",
    filename: "release-notes.pdf",
    mediaType: "application/pdf",
    url: "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9Db3VudCAxIC9LaWRzIFszIDAgUl0gPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCAzNDAgMTg0XSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMTcxID4+CnN0cmVhbQouOTQgLjk2IDEgcmcgMCAwIDM0MCAxODQgcmUgZgouMTYgLjI1IC41MiByZyAyNCAxMzkgMjkyIDIgcmUgZgpCVCAvRjEgMjIgVGYgMjQgMTUzIFRkIChSZWxlYXNlIG5vdGVzKSBUaiAvRjEgMTIgVGYgMCAtNDMgVGQgKFByZXZpZXcgZmlsZXMgZnJvbSB0aGUgY2hhdCB0cmFuc2NyaXB0LikgVGogRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjUzMwolJUVPRgo=",
  },
  document: {
    type: "file",
    filename: "runbook.docx",
    mediaType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    url: "data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,UEsDBBQAAAAIABJJiV1FF0ZYoAAAAPYAAAARAAAAd29yZC9kb2N1bWVudC54bWxtj8sJwzAMQFcxGSAqPfRg0ly6QTdwbOVDYsvICm62rx0ohdLLE/ogPXVZO7K7xyDq5beQdL43s0jUAMnO6E1qKWIovZHYGykpT5CJXWSymNISJr/B9XK5gTdLaPou64HcUWOs4Arpn3sYiFbl2IzSQS1V8sn4O/2Y0a5KZlQO40bHKShsLKoBiwkqxiSGpZxXRhWfFbn9sxY+NvD9tH8DUEsBAhQDFAAAAAgAEkmJXUUXRligAAAA9gAAABEAAAAAAAAAAAAAAIABAAAAAHdvcmQvZG9jdW1lbnQueG1sUEsFBgAAAAABAAEAPwAAAM8AAAAAAA==",
  },
  code: {
    type: "file",
    filename: "schedule.js",
    mediaType: "text/javascript",
    url: "data:text/javascript;base64,ZXhwb3J0IGNvbnN0IHJlZnJlc2hFdmVyeSA9IDMwOwo=",
  },
  dockerfile: {
    type: "file",
    filename: "Dockerfile",
    mediaType: "text/plain",
    url: "data:text/plain;base64,RlJPTSBub2RlOjIyLWFscGluZQpXT1JLRElSIC9hcHAK",
  },
  archive: {
    type: "file",
    filename: "archive.zip",
    mediaType: "application/zip",
  },
  imageFallback: {
    type: "file",
    filename: "diagram.png",
    mediaType: "image/png",
  },
  audio: { type: "file", filename: "interview.mp3", mediaType: "audio/mpeg" },
  video: { type: "file", filename: "walkthrough.mp4", mediaType: "video/mp4" },
  unknown: {
    type: "file",
    filename: "release-validation-snapshot-before-migration.bin",
    mediaType: "application/octet-stream",
  },
};
