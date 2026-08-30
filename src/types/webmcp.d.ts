/**
 * Minimal ambient types for the experimental Web Model Context Protocol
 * (WebMCP) browser API. Not yet part of TypeScript's DOM lib, so we
 * declare the surface this project actually uses rather than reaching
 * for `any`.
 *
 * Spec reference (subject to change while WebMCP is experimental):
 * https://github.com/webmachinelearning/webmcp
 */

type ModelContextToolParams = Record<string, unknown>;

interface ModelContextTool<
  TParams extends ModelContextToolParams = ModelContextToolParams,
  TResult = unknown
> {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (params: TParams) => Promise<TResult>;
}

interface ModelContext {
  registerTool: <TParams extends ModelContextToolParams, TResult>(
    tool: ModelContextTool<TParams, TResult>
  ) => void;
}

interface Navigator {
  readonly modelContext?: ModelContext;
}
