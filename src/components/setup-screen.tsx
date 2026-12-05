import { Screen } from "@/components/screen";
import { Button, Text, TextField } from "@/design-system";
import { useState } from "react";

// First launch: the first child's name. It becomes their profile; more
// children can be added later in Grown-ups → Settings.
export default function SetupScreen({
  onDone,
}: {
  onDone: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();

  async function handleSave() {
    const trimmed = name.trim();
    if (!trimmed || saving) {
      return;
    }
    setSaving(true);
    setProblem(undefined);
    try {
      await onDone(trimmed);
    } catch (error) {
      console.warn("Couldn't save the child's name:", error);
      setProblem("That didn't save. Please try again.");
      setSaving(false);
    }
  }

  return (
    <Screen center>
      <Text variant="heading">Let’s get set up</Text>
      <Text variant="body">What’s your explorer’s first name?</Text>
      <TextField
        label="First name"
        value={name}
        onChangeText={setName}
        problem={problem}
      />
      <Button label="Save" disabled={saving} onPress={() => handleSave()} />
    </Screen>
  );
}
