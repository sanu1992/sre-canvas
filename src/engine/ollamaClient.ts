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
      return 'Langflow mode selected, but no Flow ID is configured.';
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
        const errBody = await res.text();
        throw new Error(`Langflow HTTP ${res.status}: ${errBody}`);
      }
      const data = await res.json();
      const text =
        data?.outputs?.[0]?.outputs?.[0]?.results?.message?.text ||
        data?.outputs?.[0]?.outputs?.[0]?.artifacts?.message ||
        JSON.stringify(data, null, 2);
      return String(text).trim() || 'Langflow returned an empty response.';
    } catch (err) {
      return `Langflow error: ${String(err)}`;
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
        options: {
          num_ctx: 2048,
          num_predict: 300,
        },
      }),
    });

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const errJson = (await res.json()) as { error?: string };
        if (errJson.error) detail = errJson.error;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(`Ollama HTTP ${res.status}: ${detail}`);
    }

    const data = (await res.json()) as { response?: string };
    return data.response?.trim() || 'Ollama returned an empty response.';
  } catch (err) {
    return [
      `Local Ollama error (${baseUrl}, model: ${config.model}):`,
      `${String(err)}`,
      'Tip: Check `ollama list` and `ollama ps` in PowerShell, or try a smaller model in the top bar.',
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