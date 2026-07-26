import type React from "react";
import { Excalidraw } from "@excalidraw/excalidraw";

/**
 * Extract the ExcalidrawImperativeAPI type from the Excalidraw component's props.
 * This avoids deep imports that aren't exposed by the package.
 */
type ExcalidrawComponentProps = React.ComponentProps<typeof Excalidraw>;
export type ExcalidrawAPI = Parameters<NonNullable<ExcalidrawComponentProps["excalidrawAPI"]>>[0];
