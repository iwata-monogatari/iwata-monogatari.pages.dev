/* Keep both existing search pages in charge of matching and rendering. */
(() => {
  const form = document.querySelector(".dia-home .dia-form");
  if (!form) return;
  form.addEventListener("formdata", (event) => {
    const query = (event.formData.get("q") || "").trim();
    if (query) event.formData.set("q", query);
    else event.formData.delete("q");
  });
})();
