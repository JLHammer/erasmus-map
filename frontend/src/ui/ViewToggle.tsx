/*
 * ViewToggle: switches the map between the 3D globe and the flat 2D map.
 *
 * It only changes `view` in the store. CameraRig then flies out to the whole
 * earth, unfolds it and flies back in (see viewSwitch.ts), so tapping again
 * mid-transition simply turns it around.
 */

import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";

export function ViewToggle() {
  const view = useMapStore((s) => s.view);
  const toggleView = useMapStore((s) => s.toggleView);

  return (
    <Button type="button" onClick={toggleView}>
      Switch to {view === "globe" ? "2D view" : "3D view"}
    </Button>
  );
}

const Button = styled.button`
  position: fixed;
  top: 16px;
  right: 16px;
  padding: 12px 20px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
`;
