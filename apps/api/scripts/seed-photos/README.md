# Seed photos

`npm run seed` makes one profile per photo here, and every profile gets its own photo:

```
women/       one woman per photo
men/         one man per photo
nonbinary/   optional
```

- Use AI-generated portraits (or photos you have the rights and the people's permission to use). Never use
  photos of real people found online: these profiles look real in the app, and seed data ends up in
  screenshots and demos.
- Portrait orientation works best. Photos are face-cropped to 3:4 on Cloudinary.
- The same image twice (also under another name) is used only once.
- File names decide the order; the first nine women are the ones who already like the test account.
- The test account (test@qup.no) takes no photo from here, so 20 + 20 + 10 photos give 50 profiles.
