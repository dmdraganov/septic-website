export function loadAssistantChatContent() {
  return import('../components/AssistantChatContent').then(
    ({ AssistantChatContent }) => ({ default: AssistantChatContent })
  );
}

export function loadAssistantChatMarkdown() {
  return import('streamdown').then(({ Streamdown }) => ({
    default: Streamdown,
  }));
}
