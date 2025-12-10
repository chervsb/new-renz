// Supabase client must already be created elsewhere like:
// const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

document.addEventListener('DOMContentLoaded', async () => {
  // Get DOM elements to update
  const profilePhoto = document.getElementById('profilePhoto');
  const profileName = document.getElementById('profileName');
  const profileDescription = document.getElementById('profileDescription');

  try {
    // Fetch home details from your table
    const { data, error } = await supabaseClient
      .from('home_details')
      .select('*')
      .limit(1);

    if (error) {
      console.error('Error fetching home details:', error);
      return;
    }

    if (!data || data.length === 0) {
      console.warn('No home details found.');
      return;
    }

    const homeDetails = data[0];

    // Set name and description text
    profileName.textContent = homeDetails.name || '';
    profileDescription.textContent = homeDetails.description || '';

    // Fetch profile photo URL from Supabase Storage bucket "media"
    // Use property with exact casing "photo_URL"
    if (homeDetails["photo_URL"]) {
      // Generate public URL for photo from "media" bucket
      const { data: { publicUrl }, error: urlError } = supabaseClient.storage
        .from('media')
        .getPublicUrl(homeDetails["photo_URL"]);

      if (urlError) {
        console.error('Error getting photo URL:', urlError);
        profilePhoto.src = '';
        profilePhoto.alt = 'No photo available';
      } else {
        profilePhoto.src = publicUrl;
        profilePhoto.alt = `Photo of ${homeDetails.name || 'profile'}`;
      }
    } else {
      // fallback if no photo_URL
      profilePhoto.src = '';
      profilePhoto.alt = 'No photo available';
    }
  } catch (err) {
    console.error('Unexpected error:', err);
  }
});
