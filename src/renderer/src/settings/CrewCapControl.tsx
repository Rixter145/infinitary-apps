import { CREW_CAP_SHARES, type CrewCapRow, type CrewCapShare } from "@shared/crewCap";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useEffect } from "react";
import { Switch } from "../design";
import { FIRSTMATE_SELECT_STYLE } from "./GeneralTab";
import { SettingError } from "./settingRows";
import { useSettingSave } from "./useSettingSave";

/**
 * One Windows computer's processor limit for crew work (docs/heavy-runs.md,
 * "While you use a Windows PC"), on its row in Settings -> Devices. `deviceId`
 * null is the home. It draws nothing where the home names no row: a computer
 * that is not Windows, and a home from before the limit.
 */
export function CrewCapControl({ deviceId }: { deviceId: string | null }) {
  const save = useSettingSave(() => window.infinitary.devices.crewCaps());
  useEffect(() => {
    void save.refresh();
    return window.infinitary.devices.onCrewCaps(save.apply);
  }, [save.refresh, save.apply]);
  const row = save.value?.find((each) => each.deviceId === deviceId);
  if (!row) return null;
  const set = (change: Partial<CrewCapRow>) =>
    void save.save(() => window.infinitary.devices.setCrewCap({ ...row, ...change }));
  return (
    <div className="fm-devices-crew-cap" data-crew-cap={deviceId ?? "home"}>
      <div className="fm-devices-crew-cap-controls">
        <Switch
          label={m.devicesCrewCapSwitch()}
          checked={row.on}
          disabled={save.saving}
          onChange={(on) => set({ on })}
        />
        <select
          aria-label={m.devicesCrewCapShare()}
          value={row.share}
          disabled={!row.on || save.saving}
          onChange={(event) => set({ share: Number(event.target.value) as CrewCapShare })}
          style={FIRSTMATE_SELECT_STYLE}
        >
          {CREW_CAP_SHARES.map((share) => (
            <option key={share} value={share}>
              {m.devicesCrewCapOption({
                percent: formatNumber(share / 100, { style: "percent" }),
              })}
            </option>
          ))}
        </select>
      </div>
      <span className="fm-devices-detail">{m.devicesCrewCapNote()}</span>
      <SettingError error={save.error} surface="devices-crew-cap" />
    </div>
  );
}
