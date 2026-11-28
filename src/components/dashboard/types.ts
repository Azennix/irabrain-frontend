export interface MessageFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  previewUrl?: string;
}

export interface MessageAttachment {
  type: "pasted_text" | "file_upload" | "image" | "document";
  name?: string;
  mimeType?: string;
  size?: number;
  previewUrl?: string;
  characterCount?: number;
  lineCount?: number;

  // Legacy support for existing messages
  files?: MessageFile[];
}

export interface IRAResponseTextBlock {
  id: string;
  type: "text";
  content: string;
}

export interface IRAResponseVisualBlock {
  id: string;
  type: "visual";
  visual: VisualPayload;
}

export interface IRAResponseImageSearchBlock {
  id: string;
  type: "image_search";
  imageSearch: {
    query: string;
    images: {
      title: string;
      image_url: string;
      thumbnail_url: string;
      source_url: string;
      source_name: string;
      width?: number | null;
      height?: number | null;
      provider?: string;
    }[];
    total_results?: number;
    provider?: string;
    metadata?: Record<string, unknown> | null;
  };
}

export type IRAResponseBlock =
  | IRAResponseTextBlock
  | IRAResponseVisualBlock
  | IRAResponseImageSearchBlock;

export interface IRAResponseBlocks {
  version: 2;
  blocks: IRAResponseBlock[];
}

export interface Message {
  id: string;
  role: "user" | "ira";
  content: string;
  attachment?: MessageAttachment;
  attachments?: MessageAttachment[];

  // Legacy visual support
  visual?: VisualPayload | VisualPayload[];

  // V2 structured response support
  response_blocks?: IRAResponseBlocks | null;
}

export type IRAState = 
  | "analyzing"
  | "retrieving"
  | "memorizing"
  | "tool_checking"
  | "tool_executing"
  | "web_searching"
  | "routing"
  | "translating"
  | "reasoning"
  | "visualizing"
  | "composing"
  | "understanding_image";
export type VisualType =
  | "concept_map"
  | "flowchart"
  | "comparison"
  | "steps"
  | "hierarchy"
  | "cycle"
  | "timeline"
  | "system_architecture"
  | "connection_graph"
  | "decision_tree"
  | "data_chart"
  | "mind_map"
  | "blueprint"
  | "business_model_canvas";

export interface VisualNode {
  id: string;
  label: string;
  description?: string;
  parentId?: string;
  group?: string;
  layer?: string;
  color?: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface VisualEdge {
  from: string;
  to: string;
  label?: string;
  type?: "directed" | "bidirectional" | "dependency" | "optional";
}

export interface VisualStep {
  title: string;
  description?: string;
}

export interface VisualComparisonItem {
  label: string;
  values: string[];
}

export interface VisualTimelineEvent {
  title: string;
  date?: string;
  description?: string;
}

export interface VisualChartSeries {
  name: string;
  values: number[];
}

export interface VisualChartData {
  kind?: "bar" | "line" | "pie";   // NEW
  labels: string[];
  series: VisualChartSeries[];
  unit?: string;
}

export interface VisualDecisionBranch {
  from: string;
  label: string;
  to: string;
}

export interface VisualPayload {
  timeline?: VisualTimelineEvent[];
  chart?: VisualChartData;
  branches?: VisualDecisionBranch[];
  centerNodeId?: string;
  canvas?: VisualBusinessModelCanvas;

  metadata?: {
    complexity?: "simple" | "moderate" | "complex";
    layout?: "horizontal" | "vertical" | "radial" | "layered";
    source?: "answer";
  };
  type: VisualType;
  title: string;
  description?: string;
  nodes?: VisualNode[];
  edges?: VisualEdge[];
  steps?: VisualStep[];
  columns?: string[];
  comparisons?: VisualComparisonItem[];
}

export interface VisualBusinessModelCanvas {
  key_partners: string[];
  key_activities: string[];
  key_resources: string[];
  value_propositions: string[];
  customer_relationships: string[];
  channels: string[];
  customer_segments: string[];
  cost_structure: string[];
  revenue_streams: string[];
}


