import { useEffect, useState } from "react";
import { requestEntry } from "@/features/catalog/entry-requests";

interface PartFormOptions<Fields extends object> {
  initialFields: Fields;
  // Where the edit goes, after /api/catalog/.
  path: string;
  toEdit: (fields: Fields) => object;
  onSaved: () => void;
  // Reports whether closing the form now would lose anything.
  onUnsavedChange: (unsaved: boolean) => void;
}

/** The state of a season's or episode's edit form, and saving it. */
export function usePartForm<Fields extends object>({
  initialFields,
  path,
  toEdit,
  onSaved,
  onUnsavedChange,
}: PartFormOptions<Fields>) {
  const [starting] = useState(initialFields);
  const [fields, setFields] = useState(starting);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unsaved = (Object.keys(fields) as (keyof Fields)[]).some((key) => fields[key] !== starting[key]);

  useEffect(() => {
    onUnsavedChange(unsaved);
    return () => onUnsavedChange(false);
  }, [unsaved, onUnsavedChange]);

  function setField<Key extends keyof Fields>(key: Key, value: Fields[Key]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    setPending(true);
    setError(null);
    const result = await requestEntry<object>(
      path,
      { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(toEdit(fields)) },
      "Couldn't save your changes.",
    );
    setPending(false);
    if (result.error) setError(result.error);
    else onSaved();
  }

  return { fields, setField, pending, error, save };
}
