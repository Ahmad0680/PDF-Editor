export type ThemeMode = 'light' | 'dark';

export type LanguageMode = 'en' | 'bn';

export type ToolType =
  | 'select'
  | 'editText'
  | 'text'
  | 'whiteout'
  | 'redact'
  | 'draw'
  | 'highlight'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'checkbox'
  | 'image'
  | 'signature'
  | 'stamp';

export type ViewMode = 'edit' | 'organize' | 'table';

export type ScrollMode = 'single' | 'scroll';

export type FontFamilyKey = 'sans' | 'serif' | 'mono' | 'bengali';

export type StampPreset = 'APPROVED' | 'CONFIDENTIAL' | 'PAID' | 'DRAFT' | 'COPY' | 'FINAL';

export interface NormalizedPoint {
  x: number; // 0..1 relative to displayed page width
  y: number; // 0..1 relative to displayed page height
}

export interface CropInsets {
  top: number; // 0..0.4
  right: number; // 0..0.4
  bottom: number; // 0..0.4
  left: number; // 0..0.4
}

interface BaseAnnotation {
  id: string;
  pageId: string;
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
  opacity: number; // 0..1
}

export interface TextAnnotation extends BaseAnnotation {
  type: 'text';
  text: string;
  fontSize: number; // pt at 100% (72 dpi)
  fontFamily: FontFamilyKey;
  color: string;
  backgroundColor: string; // '' for transparent
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
}

export interface WhiteoutAnnotation extends BaseAnnotation {
  type: 'whiteout' | 'redact';
  fillColor: string;
}

export interface DrawAnnotation extends BaseAnnotation {
  type: 'draw' | 'highlight';
  points: NormalizedPoint[];
  strokeColor: string;
  strokeWidth: number; // pt at 100%
}

export interface ShapeAnnotation extends BaseAnnotation {
  type: 'rect' | 'ellipse' | 'line' | 'arrow';
  strokeColor: string;
  fillColor: string; // '' for transparent
  strokeWidth: number; // pt at 100%
  start?: NormalizedPoint;
  end?: NormalizedPoint;
}

export interface ImageAnnotation extends BaseAnnotation {
  type: 'image' | 'signature';
  dataUrl: string;
  aspectRatio: number;
}

export interface StampAnnotation extends BaseAnnotation {
  type: 'stamp';
  label: StampPreset | string;
  color: string;
}

export interface CheckboxAnnotation extends BaseAnnotation {
  type: 'checkbox';
  checked: boolean;
  variant: 'check' | 'cross' | 'dot';
  color: string;
  borderColor: string;
}

export type Annotation =
  | TextAnnotation
  | WhiteoutAnnotation
  | DrawAnnotation
  | ShapeAnnotation
  | ImageAnnotation
  | StampAnnotation
  | CheckboxAnnotation;

export interface PdfFormField {
  sourceKey: string;
  name: string;
  kind: 'text' | 'checkbox' | 'dropdown';
  value: string | boolean;
  options?: string[];
  readOnly?: boolean;
}

export interface PdfPageItem {
  id: string;
  kind: 'pdf' | 'blank' | 'image';
  sourceKey?: string;
  sourcePageIndex?: number;
  imageDataUrl?: string;
  /** Intrinsic width in PDF pt (at 0 rotation) */
  widthPt: number;
  /** Intrinsic height in PDF pt (at 0 rotation) */
  heightPt: number;
  /** Rotation added on top of source PDF page (0, 90, 180, 270) */
  rotation: number;
  /** Optional crop insets as fractions of displayed width/height */
  crop?: CropInsets;
}

export interface WatermarkConfig {
  enabled: boolean;
  mode: 'text' | 'image';
  text: string;
  imageDataUrl?: string;
  color: string;
  opacity: number;
  fontSize: number;
  rotation: number; // degrees, e.g. -35
  layout: 'center' | 'tile';
}

export interface PageNumberConfig {
  enabled: boolean;
  position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right';
  format: 'number' | 'of' | 'dash'; // "1" | "1 / 5" | "- 1 -"
  prefix: string;
  skipFirst: boolean;
  startAt: number;
  fontSize: number;
  color: string;
}

export interface DocumentMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
}

export interface DocumentSnapshot {
  pages: PdfPageItem[];
  annotations: Annotation[];
  watermark: WatermarkConfig;
  pageNumbers: PageNumberConfig;
  metadata: DocumentMetadata;
}

export interface ToolStyle {
  color: string;
  fillColor: string;
  textBgColor: string;
  strokeWidth: number;
  fontSize: number;
  fontFamily: FontFamilyKey;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  opacity: number;
  stampLabel: StampPreset;
}

export interface TextLineBox {
  id: string;
  text: string;
  x: number; // normalized 0..1 on displayed page
  y: number;
  w: number;
  h: number;
  fontSizePt: number;
}

export interface SearchMatch {
  pageId: string;
  pageIndex: number;
  snippet: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PaperSizeId = 'a4' | 'a3' | 'a5' | 'letter' | 'legal' | 'tabloid';
export type NupOrientation = 'auto' | 'portrait' | 'landscape';
export type NupCount = 2 | 3 | 4 | 6 | 9;

export interface NupOptions {
  pagesPerSheet: NupCount;
  paperSize: PaperSizeId;
  orientation: NupOrientation;
  marginPt: number;
  gapPt: number;
  border: boolean;
}

