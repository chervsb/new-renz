document.addEventListener('DOMContentLoaded', async () => {
  const profilePhoto = document.getElementById('profilePhoto');
  const profileName = document.getElementById('profileName');
  const profileDescription = document.getElementById('profileDescription');

  const editBtn = document.getElementById('homeEditBtn');
  const saveBtn = document.getElementById('homeSaveBtn');
  const cancelBtn = document.getElementById('homeCancelBtn');
  const actionButtons = document.getElementById('homeActionButtons');

  const photoWrapper = document.querySelector('.photo-wrapper');
  const photoInput = document.getElementById('photoInput');

  const toggleContainer = document.getElementById('toggleContainer');
  const toggleButtonActive = document.getElementById('toggleButtonActive');

  let currentHomeDetails = null;
  let uploadingFile = null;
  let isEditMode = false;
  let isUserSignedIn = false;

  // Toggle photo hover effect & cursor based on auth and edit mode
  function updatePhotoWrapperHover() {
    if (isUserSignedIn && isEditMode) {
      photoWrapper.classList.add('editable');
      photoWrapper.style.cursor = 'pointer';
    } else {
      photoWrapper.classList.remove('editable');
      photoWrapper.style.cursor = 'default';
    }
  }

  // Check if user is signed in and update edit UI visibility and toggle container
  async function checkUserAuth() {
    const {
      data: { user },
    } = await supabaseClient.auth.getUser();

    isUserSignedIn = !!user;
    editBtn.style.display = isUserSignedIn ? 'inline-block' : 'none';
    toggleContainer.style.display = isUserSignedIn && isEditMode ? 'inline-block' : 'none';
    updatePhotoWrapperHover();
  }

  // Load home details and update UI
  async function loadHomeDetails() {
    const { data, error } = await supabaseClient.from('home_details').select('*').limit(1);

    if (error) {
      console.error('Error fetching home details:', error);
      return;
    }
    if (!data || data.length === 0) {
      console.warn('No home details found.');
      return;
    }

    currentHomeDetails = data[0];
    profileName.textContent = currentHomeDetails.name || '';
    profileDescription.textContent = currentHomeDetails.description || '';

    if (currentHomeDetails.photo_URL) {
      const {
        data: { publicUrl },
        error: urlError,
      } = supabaseClient.storage.from('media').getPublicUrl(currentHomeDetails.photo_URL);

      if (!urlError && publicUrl) {
        profilePhoto.src = publicUrl;
        profilePhoto.alt = `Photo of ${currentHomeDetails.name}`;
      } else {
        console.error('Error fetching photo URL:', urlError);
        profilePhoto.src = '';
        profilePhoto.alt = 'No photo available';
      }
    } else {
      profilePhoto.src = '';
      profilePhoto.alt = 'No photo available';
    }

    exitEditMode();
  }

  // Enter edit mode: enable editing fields, show controls and toggle
  function enterEditMode() {
    isEditMode = true;
    profileName.contentEditable = 'true';
    profileDescription.contentEditable = 'true';
    profileName.focus();
    actionButtons.classList.remove('hidden');
    toggleContainer.style.display = 'inline-block';
    updatePhotoWrapperHover();
  }

  // Exit edit mode: disable editing, hide controls and toggle
  function exitEditMode() {
    isEditMode = false;
    profileName.contentEditable = 'false';
    profileDescription.contentEditable = 'false';
    actionButtons.classList.add('hidden');
    toggleContainer.style.display = 'none';
    uploadingFile = null;
    photoInput.value = null;
    updatePhotoWrapperHover();
  }

  // Clicking photo triggers file input only in edit mode
  photoWrapper.addEventListener('click', () => {
    if (isEditMode) photoInput.click();
  });

  // Preview selected image immediately
  photoInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      uploadingFile = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (evt) => {
        profilePhoto.src = evt.target.result;
      };
      reader.readAsDataURL(uploadingFile);
    }
  });

  // Edit button event
  editBtn.addEventListener('click', enterEditMode);

  // Cancel button event
  cancelBtn.addEventListener('click', () => {
    exitEditMode();
    loadHomeDetails();
  });

  // Save button event: upload photo if updated, then update home_details
  saveBtn.addEventListener('click', async () => {
    const newName = profileName.textContent.trim();
    const newDescription = profileDescription.textContent.trim();

    if (!newName || !newDescription) {
      alert('Name and description cannot be empty.');
      return;
    }

    let photoFileName = currentHomeDetails.photo_URL;

    try {
      if (uploadingFile) {
        photoFileName = `${Date.now()}_${uploadingFile.name}`;
        const { error: uploadError } = await supabaseClient.storage
          .from('media')
          .upload(photoFileName, uploadingFile, { upsert: true });
        if (uploadError) {
          alert('Photo upload failed: ' + uploadError.message);
          return;
        }
      }

      const { error: updateError } = await supabaseClient.from('home_details')
        .update({
          name: newName,
          description: newDescription,
          photo_URL: photoFileName,
        })
        .eq('id', currentHomeDetails.id);

      if (updateError) {
        alert('Update failed: ' + updateError.message);
        return;
      }

      alert('Profile updated successfully!');
      exitEditMode();
      await loadHomeDetails();
      await checkUserAuth();

    } catch (err) {
      alert('Unexpected error: ' + err.message);
      console.error(err);
    }
  });

  // Load and set toggle based on the "Home" button's button_active status
  async function loadButtonsActiveStatus() {
    const { data, error } = await supabaseClient.from('buttons').select('button_active').eq('button_name', 'Home').single();
    if (error) {
      console.error('Error fetching Home button status:', error);
      toggleButtonActive.checked = false;
      return;
    }
    toggleButtonActive.checked = data?.button_active === true;
  }

  // Toggle event to update the "Home" button's active status
  toggleButtonActive.addEventListener('change', async () => {
    const newActiveValue = toggleButtonActive.checked;
    try {
      const { error } = await supabaseClient
        .from('buttons')
        .update({ button_active: newActiveValue })
        .eq('button_name', 'Home');
      if (error) {
        alert('Failed to update Home button status: ' + error.message);
        toggleButtonActive.checked = !newActiveValue; // revert on error
      } else {
        alert(`Home button is now ${newActiveValue ? 'enabled' : 'disabled'}.`);
      }
    } catch (err) {
      alert('Unexpected error: ' + err.message);
      toggleButtonActive.checked = !newActiveValue; // revert on error
    }
  });

  // INITIALIZATION
  await checkUserAuth();
  await loadHomeDetails();
  await loadButtonsActiveStatus();

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    checkUserAuth();
  });
});