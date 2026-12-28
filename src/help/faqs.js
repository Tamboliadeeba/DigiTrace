export const FAQS = [
  ['How do I submit a financial fraud complaint?', 'Choose Submit Complaint and enter a title, description, amount in rupees, transaction ID and incident date.'],
  ['How can I track my complaint status?', 'Open My Complaints. A complaint is Submitted, Under Review, Resolved or Rejected.'],
  ['What documents can I upload as evidence?', 'PNG, JPG or PDF files, up to 5 MB each.'],
  ['Can I update an already submitted complaint?', 'Editing complaint details is not currently supported. You can add evidence from the complaint’s details in My Complaints.'],
  ['How long does the investigation process take?', 'There is no fixed timeline. Check My Complaints for the latest status.'],
  ['How will I receive updates about my complaint?', 'You get a notification when an investigator updates your complaint. Check the bell at the top of the page.'],
  ['Is my personal information secure?', 'You must sign in to see your complaints. Other users cannot see them; investigators can, in order to review them.'],
  ['What should I do if I uploaded the wrong document?', 'Removing evidence is not currently supported. Upload the correct file to the same complaint.'],
];
export const searchFaqs = (q) => FAQS.filter((f) => f.join(' ').toLowerCase().includes(q.trim().toLowerCase()));
