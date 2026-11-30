export async function askOllama(
  prompt: string,
  model = 'qwen3-vl-16k',
  baseUrl = 'http://127.0.0.1:11434'
): Promise<string> {
  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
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
      `Could not reach local Ollama at ${baseUrl} (model: ${model}).`,
      `Error: ${String(err)}`,
      '',
      'Fix:',
      '1. Ensure Ollama is running locally.',
      '2. Verify the model name in the input box matches `ollama list`.',
      '3. If running from Vercel/GitHub Pages, set OLLAMA_ORIGINS="*" on your machine and restart Ollama.',
    ].join('\n');
  }
}