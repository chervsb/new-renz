

document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('schoolsContainer');

  async function loadSchools() {
    const { data, error } = await supabaseClient
      .from('about_schools')
      .select('school_name, photoURL, year')
      .order('position', { ascending: true });

    if (error) {
      console.error('Error fetching about_schools:', error);
      container.textContent = 'Failed to load schools.';
      return;
    }

    if (!data || data.length === 0) {
      container.textContent = 'No schools found.';
      return;
    }

    container.innerHTML = ''; // Clear existing content

    data.forEach((school) => {
      const { school_name, photoURL, year } = school;

      // Generate public URL for image file from 'media' bucket
      const { data: urlData, error: urlError } = supabaseClient.storage.from('media').getPublicUrl(photoURL);

      const imageSrc = !urlError && urlData ? urlData.publicUrl : '';

      const schoolItem = document.createElement('div');
      schoolItem.className = 'school-item';
      schoolItem.tabIndex = 0; // Make focusable for accessibility

      const img = document.createElement('img');
      img.src = imageSrc;
      img.alt = school_name || 'School image';
      schoolItem.appendChild(img);

      const overlay = document.createElement('div');
      overlay.className = 'school-overlay';
      overlay.textContent = `${school_name} ${year ? '(' + year + ')' : ''}`;
      schoolItem.appendChild(overlay);

      container.appendChild(schoolItem);
    });
  }

  await loadSchools();
});