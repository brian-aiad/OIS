// Quotzal is the sole intake writer. Stale tabs receive an explicit handoff,
// never an accepted receipt or a second copy in this marketing website.
export default {
  fetch() {
    return Response.json({
      code: 'HOSTED_FORM_REQUIRED',
      error: 'Please open the current Original Insurance quote form.',
      formUrl: 'https://quotzal.com/f/original-insurance',
    }, {status:409, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  },
};
