document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('schoolsContainer');

  const editBtn = document.getElementById('aboutEditBtn');
  const saveBtn = document.getElementById('aboutSaveBtn');
  const cancelBtn = document.getElementById('aboutCancelBtn');
  const actionButtons = document.getElementById('aboutActionButtons');

  // Added for toggle
  const toggleContainer = document.getElementById('aboutToggleContainer');
  const toggleButtonActive = document.getElementById('aboutToggleButtonActive');

  let aboutSchools = [];
  let uploadingFileMap = {};
  let isEditMode = false;
  let isUserSignedIn = false;

  // Check user authentication and toggle UI
  async function checkUserAuth() {
    const { data: { user } } = await supabaseClient.auth.getUser();
    isUserSignedIn = Boolean(user);
    editBtn.style.display = isUserSignedIn ? 'inline-block' : 'none';
    toggleContainer.style.display = isUserSignedIn && isEditMode ? 'inline-block' : 'none';

    if (!isUserSignedIn && isEditMode) {
      exitEditMode();
    }
  }

  // Load schools ordered by position ascending
  async function loadSchools() {
    const { data, error } = await supabaseClient.from('about_schools')
      .select('*')
      .order('position', { ascending: true });

    if (error) {
      container.textContent = 'Failed to load schools.';
      console.error('Error loading schools:', error);
      return;
    }
    if (!data.length) {
      container.textContent = 'No schools found.';
      return;
    }

    aboutSchools = data;
    container.innerHTML = '';

    for (const school of aboutSchools) {
      const { id, school_name, year, photoURL } = school;

      const { data: urlData, error: urlError } = supabaseClient.storage.from('media').getPublicUrl(photoURL);
      const imgSrc = !urlError && urlData ? urlData.publicUrl : '';

      // Create school item container
      const item = document.createElement('div');
      item.className = 'school-item';
      item.dataset.schoolId = id;

      // Photo wrapper with overlay
      const photoWrapper = document.createElement('div');
      photoWrapper.className = 'photo-wrapper';

      // Image element
      const img = document.createElement('img');
      img.src = imgSrc;
      img.alt = school_name || 'School Image';

      // Hidden file input for uploading new photo per school
      const photoInput = document.createElement('input');
      photoInput.type = 'file';
      photoInput.accept = 'image/*';
      photoInput.style.display = 'none';

      // Overlay (showing "Update Photo" in edit mode, or school name + year otherwise)
      const overlay = document.createElement('div');
      overlay.className = 'school-overlay';

      // When NOT editing show school name and year
      if (!isEditMode) {
        overlay.textContent = `${school_name} ${year ? '(' + year + ')' : ''}`;
      } else {
        // In edit mode overlay shows "Update Photo"
        overlay.textContent = 'Update Photo';
      }

      photoWrapper.appendChild(img);
      photoWrapper.appendChild(overlay);
      photoWrapper.appendChild(photoInput);
      item.appendChild(photoWrapper);

      // Add container for text inputs below image (only shown in edit mode)
      const inputsContainer = document.createElement('div');
      inputsContainer.className = 'school-inputs-container';

      // name input
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'school-name-input';
      nameInput.value = school_name;
      nameInput.placeholder = "School Name";

      // year input
      const yearInput = document.createElement('input');
      yearInput.type = 'text';
      yearInput.className = 'school-year-input';
      yearInput.value = year || '';
      yearInput.placeholder = "Year";

      inputsContainer.appendChild(nameInput);
      inputsContainer.appendChild(yearInput);

      if (!isEditMode) {
        inputsContainer.style.display = 'none';
      }
      item.appendChild(inputsContainer);

      container.appendChild(item);

      // Clicking photo opens file input if in edit mode
      photoWrapper.addEventListener('click', () => {
        if (isEditMode) {
          photoInput.click();
        }
      });

      // Preview uploaded image immediately
      photoInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
          uploadingFileMap[id] = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (evt) => {
            img.src = evt.target.result;
          };
          reader.readAsDataURL(uploadingFileMap[id]);
        }
      });
    }
  }

  // Enter edit mode handler
  function enterEditMode() {
    if (!isUserSignedIn) {
      alert('Please log in to edit.');
      return;
    }
    isEditMode = true;
    actionButtons.classList.remove('hidden');
    toggleContainer.style.display = 'inline-block';  // Show toggle in edit mode

    container.querySelectorAll('.school-item').forEach(item => {
      // Show inputs container
      const inputsContainer = item.querySelector('.school-inputs-container');
      if (inputsContainer) inputsContainer.style.display = 'block';

      // Change overlay text
      const overlay = item.querySelector('.school-overlay');
      if (overlay) overlay.textContent = 'Update Photo';

      // Make photo pointer cursor
      const photoWrapper = item.querySelector('.photo-wrapper');
      if (photoWrapper) photoWrapper.style.cursor = 'pointer';
    });
  }

  // Exit edit mode handler
  async function exitEditMode() {
    isEditMode = false;
    actionButtons.classList.add('hidden');
    toggleContainer.style.display = 'none';  // Hide toggle when exiting edit mode
    uploadingFileMap = {};
    await loadSchools(); // reload original data to reset UI
  }

  // Save edited data: upload photos and update DB rows
  async function saveEdits() {
    for (const school of aboutSchools) {
      const id = school.id;
      const item = container.querySelector(`.school-item[data-school-id='${id}']`);
      if (!item) continue;

      const nameInput = item.querySelector('.school-name-input');
      const yearInput = item.querySelector('.school-year-input');

      const newName = nameInput.value.trim();
      const newYear = yearInput.value.trim();

      if (!newName) {
        alert('School name cannot be empty.');
        return false;
      }

      let photoFileName = school.photoURL;
      const fileToUpload = uploadingFileMap[id];

      try {
        if (fileToUpload) {
          photoFileName = `${Date.now()}_${fileToUpload.name}`;
          const { error: uploadError } = await supabaseClient.storage
            .from('media')
            .upload(photoFileName, fileToUpload, { upsert: true });
          if (uploadError) {
            alert(`Photo upload failed for "${newName}": ${uploadError.message}`);
            return false;
          }
        }

        const { error: updateError } = await supabaseClient.from('about_schools')
          .update({ school_name: newName, year: newYear, photoURL: photoFileName })
          .eq('id', id);

        if (updateError) {
          alert(`Update failed for "${newName}": ${updateError.message}`);
          return false;
        }
      } catch (error) {
        alert(`Unexpected error for "${newName}": ${error.message}`);
        return false;
      }
    }
    alert('Schools updated successfully!');
    return true;
  }

  // Load and set toggle based on the "About" button's button_active status
  async function loadButtonsActiveStatus() {
    const { data, error } = await supabaseClient.from('buttons').select('button_active').eq('button_name', 'About').single();
    if (error) {
      console.error('Error fetching About button status:', error);
      toggleButtonActive.checked = false;
      return;
    }
    toggleButtonActive.checked = data?.button_active === true;
  }

  // Toggle event to update the "About" button's active status
  toggleButtonActive.addEventListener('change', async () => {
    const newActiveValue = toggleButtonActive.checked;
    try {
      const { error } = await supabaseClient
        .from('buttons')
        .update({ button_active: newActiveValue })
        .eq('button_name', 'About');
      if (error) {
        alert('Failed to update About button status: ' + error.message);
        toggleButtonActive.checked = !newActiveValue; // revert on error
      } else {
        alert(`About button is now ${newActiveValue ? 'enabled' : 'disabled'}.`);
      }
    } catch (err) {
      alert('Unexpected error: ' + err.message);
      toggleButtonActive.checked = !newActiveValue; // revert on error
    }
  });

  // Event listeners
  editBtn.addEventListener('click', enterEditMode);

  saveBtn.addEventListener('click', async () => {
    if (await saveEdits()) {
      await exitEditMode();
    }
  });

  cancelBtn.addEventListener('click', () => {
    exitEditMode();
  });

  // Initialize
  await checkUserAuth();
  await loadSchools();
  await loadButtonsActiveStatus();  // Load initial toggle state

  supabaseClient.auth.onAuthStateChange(() => {
    checkUserAuth();
  });
});