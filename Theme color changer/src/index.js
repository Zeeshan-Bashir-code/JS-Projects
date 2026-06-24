const navBgColorClasses = [
  "bg-gray-300",
  "bg-green-300",
  "bg-blue-300",
  "bg-purple-300",
];
const btnTextColorClasses = [
  "text-white",
  "text-gray-700",
  "text-green-700",
  "text-blue-700",
  "text-purple-700",
];
const btnBgClasses = [
  'bg-purple-400', 
  'bg-gray-400',
  'bg-green-400',
  'bg-blue-400',
];
const btnBorderClasses = [
  "border-purple-700",
  "border-gray-700",
  "border-green-700",
  "border-blue-700",
];
const sectionBgClasses = [
  "bg-white",
  "bg-gray-100",
  "bg-blue-100",
  "bg-purple-100",
];
const headingColorClasses = [
  "text-black",
  "text-gray-700",
  "text-blue-700",
  "text-purple-700",
];
const subHeadingColorClasses = [
  "text-gray-500",
  "text-black",
  "text-blue-500",
  "text-purple-500",
  "text-gray-700",
];
const sectionTextColorClasses = [
  "text-black",
  "text-white",
  "text-gray-400",
  "text-gray-600",
  "text-blue-800",
];
const sidebarBgClasses = [
  "bg-gray-800",
  "bg-amber-800",
  "bg-amber-300",
  "bg-gray-900",
  "bg-purple-900",
];


// Save theme to localStorage
function saveTheme(key, value) {
  localStorage.setItem(key, value);
}

// Load theme from localStorage
function loadTheme(key, defaultValue) {
  return localStorage.getItem(key) || defaultValue;
}

function changeNavBackground(newClass) {
  const navBg = document.getElementById("navBackground");
  navBg.classList.remove(...navBgColorClasses);
  navBg.classList.add(newClass);
  saveTheme("navBackground", newClass);
}

function changeButtonTextColor(newClass) {
  document.querySelectorAll('.nav-button').forEach(btn => {
    btn.classList.remove(...btnTextColorClasses);
    btn.classList.add(newClass);
  });
  saveTheme('buttonTextColor', newClass);
}

function changeButtonColor(newClass) {
  document.querySelectorAll('.nav-button').forEach((btn) => {
    btn.classList.remove(...btnBgClasses);
    btn.classList.add(newClass);
  });
  saveTheme('buttonColor', newClass);
}

function changeButtonBorder(newClass) {
  document.querySelectorAll(".nav-button").forEach((btn) => {
    btn.classList.remove(...btnBorderClasses);
    btn.classList.add(newClass);
  });
  saveTheme("buttonBorder", newClass);
}

function changeSectionBackground(newClass) {
  const section = document.getElementById("sectionBackground");
  section.classList.remove(...sectionBgClasses);
  section.classList.add(newClass);
  saveTheme("sectionBackground", newClass);
}

function changeMainHeadingColor(newClass) {
  const heading = document.getElementById("mainHeading");
  heading.classList.remove(...headingColorClasses);
  heading.classList.add(newClass);
  saveTheme("mainHeadingColor", newClass);
}

function changeSubHeadingColor(newClass) {
  document.querySelectorAll(".subHeading").forEach((h) => {
    h.classList.remove(...subHeadingColorClasses);
    h.classList.add(newClass);
  });
  saveTheme("subHeadingColor", newClass);
}

function changeSectionTextColor(newClass) {
  document.querySelectorAll(".sectionText").forEach((p) => {
    p.classList.remove(...sectionTextColorClasses);
    p.classList.add(newClass);
  });
  saveTheme("sectionTextColor", newClass);
}

function changeSidebarBackground(newClass) {
  const sidebar = document.getElementById("sidebar");
  sidebar.classList.remove(...sidebarBgClasses);
  sidebar.classList.add(newClass);
  saveTheme("sidebarBackground", newClass);
}

// Apply saved theme on page load
function applyStoredTheme() {
  const savedNavBg = loadTheme("navBackground", null);
  if (savedNavBg) changeNavBackground(savedNavBg);

  const savedBtnText = loadTheme("buttonTextColor", null);
  if (savedBtnText) changeButtonTextColor(savedBtnText);

  const savedBtnColor = loadTheme("buttonColor", null);
  if (savedBtnColor) changeButtonColor(savedBtnColor);

  const savedBtnBorder = loadTheme("buttonBorder", null);
  if (savedBtnBorder) changeButtonBorder(savedBtnBorder);

  const savedSectionBg = loadTheme("sectionBackground", null);
  if (savedSectionBg) changeSectionBackground(savedSectionBg);

  const savedMainHeading = loadTheme("mainHeadingColor", null);
  if (savedMainHeading) changeMainHeadingColor(savedMainHeading);

  const savedSubHeading = loadTheme("subHeadingColor", null);
  if (savedSubHeading) changeSubHeadingColor(savedSubHeading);

  const savedSectionText = loadTheme("sectionTextColor", null);
  if (savedSectionText) changeSectionTextColor(savedSectionText);

  const savedSidebar = loadTheme("sidebarBackground", null);
  if (savedSidebar) changeSidebarBackground(savedSidebar);
}

// Load saved theme when page loads
window.addEventListener("DOMContentLoaded", applyStoredTheme);
