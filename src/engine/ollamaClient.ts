export interface AiConfig {
  provider: 'ollama' | 'langflow';
  model: string;
  ollamaBaseUrl?: string;
  langflowBaseUrl?: string;
  langflowFlowId?: string;
}

export async function queryLocalAi(
  prompt: string,
  config: AiConfig
): Promise<string> {
  if (config.provider === 'langflow') {
    const base = config.langflowBaseUrl || 'http://127.0.0.1:7860';
    const flowId = config.langflowFlowId?.trim();
    if (!flowId) {
      return [
        'Langflow mode selected, but no Langflow Flow ID is entered.',
        'Switch provider to "Ollama" (default) or enter your Langflow Flow ID from http://127.0.0.1:7860.',
      ].join('\n');
    }

    try {
      const res = await fetch(`${base}/api/v1/run/${encodeURIComponent(flowId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input_value: prompt,
          input_type: 'chat',
          output_type: 'chat',
        }),
      });
      if (!res.ok) {
        throw new Error(`Langflow HTTP ${res.status} (${res.statusText})`);
      }
      const data = await res.json();
      const text =
        data?.outputs?.[0]?.outputs?.[0]?.results?.message?.text ||
        data?.outputs?.[0]?.outputs?.[0]?.artifacts?.message ||
        JSON.stringify(data, null, 2);
      return String(text).trim() || 'Langflow returned an empty response.';
    } catch (err) {
      return [
        `Could not reach local Langflow at ${base} (flow: ${flowId}).`,
        `Error: ${String(err)}`,
        'Tip: Switch AI mode to "Ollama" if Langflow isn’t running.',
      ].join('\n');
    }
  }

  const baseUrl = config.ollamaBaseUrl || 'http://127.0.0.1:11434';
  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model || 'qwen3-vl-16k',
        prompt,
        stream: false,
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status} (${res.statusText})`);
    }

    const data = (await res.json()) as { response?: string };
    return data.response?.trim() || 'Ollama returned an empty response.';
  } catch (err) {
    return [
      `Could not reach local Ollama at ${baseUrl} (model: ${config.model}).`,
      `Error: ${String(err)}`,
      '',
      'Fix:',
      '1. Make sure Ollama is running locally (`ollama serve` or system tray).',
      '2. Check that the model name matches `ollama list`.',
      '3. If opening from a hosted URL, set OLLAMA_ORIGINS="*" and restart Ollama.',
    ].join('\n');
  }
}

export async function askOllama(
  prompt: string,
  model = 'qwen3-vl-16k',
  baseUrl = 'http://127.0.0.1:11434'
): Promise<string> {
  return queryLocalAi(prompt, {
    provider: 'ollama',
    model,
    ollamaBaseUrl: baseUrl,
  });
}