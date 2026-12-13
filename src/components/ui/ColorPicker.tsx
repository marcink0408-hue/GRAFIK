import React from 'react';

/**
 * ColorPicker – prosty selektor koloru z presetami RED PLASMA.
 */
interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  presets?: string[];
}

export const ColorPicker = ({
  value,
  onChange,
  label,
  presets = ['#ff003c', '#ff4d55', '#ff0055', '#cc002e', '#8b0000', '#dc143c'],
}: ColorPickerProps): React.JSX.Element => {
  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-gray-300 uppercase tracking-wider">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-10 h-10 cursor-pointer border-none rounded-lg bg-transparent p-0 hover:scale-110 transition-transform"
          title={label}
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-20 bg-black/50 border border-red-500/30 rounded px-2 py-1 text-xs text-white focus:ring-2 focus:ring-red-500 outline-none"
        />
      </div>
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {presets.map((preset) => (
            <button
              key={preset}
              onClick={() => onChange(preset)}
              className="w-5 h-5 rounded-full cursor-pointer hover:scale-110 transition-transform"
              style={{ backgroundColor: preset, border: '1px solid rgba(255,255,255,0.3)' }}
              title={preset}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default ColorPicker;