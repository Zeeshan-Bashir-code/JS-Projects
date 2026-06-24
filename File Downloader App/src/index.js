const btn = document.getElementById("button");
const input = document.getElementById("inputField");

btn.onclick = async () => {
  if (!input.value) return alert("Enter URL");

  const res = await fetch(input.value);
  const blob = await res.blob();

  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "";
  a.click();

  input.value = "";
};
