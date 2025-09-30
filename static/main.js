// Global variables for autocomplete and tags
let allIngredients = [];
let currentHighlight = -1;
let selectedIngredients = [];

// Load ingredients when page loads
async function loadIngredients() {
  try {
    const response = await fetch("/api/ingredients");
    const data = await response.json();
    allIngredients = data.ingredients || [];
  } catch (error) {
    console.error("Error loading ingredients:", error);
  }
}

// Tag management functions
function addIngredientTag(ingredient) {
  const cleanIngredient = ingredient.trim().toLowerCase();
  if (!cleanIngredient || selectedIngredients.includes(cleanIngredient)) {
    return;
  }
  
  selectedIngredients.push(cleanIngredient);
  renderTags();
}

function removeIngredientTag(ingredient) {
  selectedIngredients = selectedIngredients.filter(ing => ing !== ingredient);
  renderTags();
}

function renderTags() {
  const container = document.getElementById("tags-container");
  if (!container) return;
  
  container.innerHTML = "";
  
  selectedIngredients.forEach(ingredient => {
    const tag = document.createElement("div");
    tag.className = "ingredient-tag";
    tag.innerHTML = `
      <span>${ingredient}</span>
      <button class="remove-btn" onclick="removeIngredientTag('${ingredient}')" type="button">×</button>
    `;
    container.appendChild(tag);
  });
  
  // Update smart suggestions when tags change
  updateSmartSuggestions();
}

// Autocomplete functionality
function setupAutocomplete() {
  const ingredientInput = document.getElementById("ingredient-input");
  const dropdown = document.getElementById("autocomplete-dropdown");

  if (!ingredientInput || !dropdown) {
    console.error("Required elements not found");
    return;
  }

  ingredientInput.addEventListener("input", handleInput);
  ingredientInput.addEventListener("keydown", handleKeydown);
  document.addEventListener("click", handleDocumentClick);

  function handleInput(e) {
    const value = e.target.value.trim();
    
    if (value.length < 2) {
      hideDropdown();
      return;
    }

    // Filter and prioritize ingredients
    const exactMatches = [];
    const startsWith = [];
    const contains = [];
    
    allIngredients.forEach(ingredient => {
      const lowerIng = ingredient.toLowerCase();
      const lowerValue = value.toLowerCase();
      
      if (lowerIng === lowerValue || selectedIngredients.includes(lowerIng)) {
        return; // Skip exact matches and already selected
      }
      
      if (lowerIng.startsWith(lowerValue)) {
        startsWith.push(ingredient);
      } else if (lowerIng.includes(lowerValue)) {
        contains.push(ingredient);
      }
    });
    
    // Combine and prioritize: exact prefix matches first, then contains
    const matches = [...startsWith.slice(0, 5), ...contains.slice(0, 3)].slice(0, 8);

    if (matches.length > 0) {
      showSuggestions(matches);
    } else {
      hideDropdown();
    }
  }

  function handleKeydown(e) {
    const dropdown = document.getElementById("autocomplete-dropdown");
    const items = dropdown.querySelectorAll(".autocomplete-item");

    if (dropdown.style.display === "none" || items.length === 0) {
      // Handle Enter key even when dropdown is not visible
      if (e.key === "Enter") {
        e.preventDefault();
        const input = document.getElementById("ingredient-input");
        const value = input.value.trim();
        if (value) {
          addIngredientTag(value);
          input.value = "";
          hideDropdown();
        }
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        currentHighlight = Math.min(currentHighlight + 1, items.length - 1);
        updateHighlight(items);
        break;
      case "ArrowUp":
        e.preventDefault();
        currentHighlight = Math.max(currentHighlight - 1, -1);
        updateHighlight(items);
        break;
      case "Enter":
        e.preventDefault();
        if (currentHighlight >= 0 && currentHighlight < items.length) {
          selectIngredient(items[currentHighlight].textContent);
        } else {
          // Add the typed ingredient directly
          const input = document.getElementById("ingredient-input");
          const value = input.value.trim();
          if (value) {
            addIngredientTag(value);
            input.value = "";
            hideDropdown();
          }
        }
        break;
      case "Escape":
        hideDropdown();
        break;
    }
  }

  function handleDocumentClick(e) {
    if (!e.target.closest(".autocomplete-container")) {
      hideDropdown();
    }
  }

  function showSuggestions(matches) {
    const dropdown = document.getElementById("autocomplete-dropdown");
    dropdown.innerHTML = "";
    currentHighlight = -1;

    matches.forEach((ingredient, index) => {
      const item = document.createElement("div");
      item.className = "autocomplete-item";
      item.textContent = ingredient;
      item.addEventListener("click", () => selectIngredient(ingredient));
      dropdown.appendChild(item);
    });

    dropdown.style.display = "block";
  }

  function hideDropdown() {
    const dropdown = document.getElementById("autocomplete-dropdown");
    dropdown.style.display = "none";
    currentHighlight = -1;
  }

  function updateHighlight(items) {
    items.forEach((item, index) => {
      item.classList.toggle("highlighted", index === currentHighlight);
    });
  }

  function selectIngredient(ingredient) {
    const input = document.getElementById("ingredient-input");
    addIngredientTag(ingredient);
    input.value = "";
    hideDropdown();
    input.focus();
  }
}

// Smart suggestions functionality
async function updateSmartSuggestions() {
  const suggestionsPanel = document.getElementById("smart-suggestions");
  const suggestionsContainer = document.getElementById("suggestions-container");
  
  if (selectedIngredients.length === 0) {
    suggestionsPanel.style.display = "none";
    return;
  }
  
  try {
    const response = await fetch("/api/smart-suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ingredients: selectedIngredients })
    });
    
    const data = await response.json();
    const suggestions = data.suggestions || [];
    
    if (suggestions.length === 0) {
      suggestionsPanel.style.display = "none";
      return;
    }
    
    suggestionsContainer.innerHTML = "";
    suggestions.slice(0, 10).forEach(suggestion => {
      const item = document.createElement("div");
      item.className = "suggestion-item";
      item.innerHTML = `
        <span>${suggestion.ingredient}</span>
        <span class="suggestion-meta">(${suggestion.recipe_count} recipes)</span>
        <button class="add-btn" onclick="addSuggestedIngredient('${suggestion.ingredient}')" type="button">+</button>
      `;
      item.title = `Used in: ${suggestion.recipes.join(", ")}`;
      suggestionsContainer.appendChild(item);
    });
    
    suggestionsPanel.style.display = "block";
  } catch (error) {
    console.error("Error fetching smart suggestions:", error);
    suggestionsPanel.style.display = "none";
  }
}

function addSuggestedIngredient(ingredient) {
  addIngredientTag(ingredient);
}

// Make functions globally accessible for onclick handlers
window.removeIngredientTag = removeIngredientTag;
window.addSuggestedIngredient = addSuggestedIngredient;

// Initialize when page loads
document.addEventListener("DOMContentLoaded", () => {
  loadIngredients();
  setupAutocomplete();
});

document.getElementById("findBtn").addEventListener("click", async () => {
    const allow_subs = document.getElementById("allow_subs").checked;
    const max_subs = parseInt(document.getElementById("max_subs").value || "1");
  
    const resp = await fetch("/api/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ingredients: selectedIngredients, allow_subs: allow_subs, max_subs: max_subs, top_k: 8 })
    });
    const data = await resp.json();
    renderResults(data);
  });
  
  function renderResults(data) {
    const root = document.getElementById("results");
    root.innerHTML = "";
    const pantry = data.pantry || [];
    const header = document.createElement("div");
    header.className = "panel";
    header.innerHTML = `<strong>🥘 Pantry (canonicalized):</strong> ${pantry.join(", ")}`;
    root.appendChild(header);
  
    (data.results || []).forEach(res => {
      const card = document.createElement("div");
      card.className = "card";
      const title = document.createElement("h3");
      title.textContent = `📝 ${res.title} — Match Quality ${res.match_quality}% — Ingredient Match ${res.ingredient_match_percentage}%`;
      card.appendChild(title);
  
      const info = document.createElement("div");
      info.innerHTML = `<em>Time:</em> ${res.time_minutes || "-"} min &nbsp; | &nbsp; <em>Missing:</em> ${res.missing_count}`;
      card.appendChild(info);
  
      if (res.missing && res.missing.length > 0) {
        const missList = document.createElement("div");
        missList.innerHTML = "<strong>❌ You're missing:</strong>";
        const ul = document.createElement("ul");
        res.missing.forEach(m => {
          const li = document.createElement("li");
          const suggestion = res.suggested_replacements && res.suggested_replacements[m] ? res.suggested_replacements[m] : "No suitable replacements found.";
          li.innerHTML = `<span class="miss">${m}</span> — <em>Suggested replacements:</em> ${suggestion}`;
          ul.appendChild(li);
        });
        missList.appendChild(ul);
        card.appendChild(missList);
      } else {
        const ok = document.createElement("div");
        ok.innerHTML = `<strong>✅ Ready to make!</strong>`;
        card.appendChild(ok);
      }
  
      if (res.can_make_with_subs) {
        const note = document.createElement("div");
        note.className = "hint";
        note.innerHTML = `<strong>💡 Good news:</strong> ${res.substitution_example || "This recipe can be made with available substitutions!"}`;
        card.appendChild(note);
      }
  
      root.appendChild(card);
    });
  
    if ((data.results || []).length === 0) {
      root.innerHTML += "<div class='panel'>No suggestions found.</div>";
    }
  }