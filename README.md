# create-chasi-ts

Makes [Chasi](https://github.com/rocketbean/chasi-ts) projects, and new files in them.
Chasi is a TypeScript MVC framework for Node.js, built on Express.

You need [git](https://git-scm.com), and Node.js 20.19, 22.12 or 24, or a newer version of one of these.

## Make a project

```bash
npm init @rocketbean/chasi-ts my-app
cd my-app
npm run dev
```

Then open the address that it shows, usually `http://localhost:3010`. The logins and the models
need [MongoDB](https://www.mongodb.com). Without it you see a connection error, and Chasi still starts.

The first command asks for a description, a version, an author and an email, and Enter takes the default.
Then it:

1. downloads the newest release of Chasi into a **new folder** with the name of the project
2. leaves out what is only about Chasi itself: `CHANGELOG.md`, `.github` and `test/framework`
3. fills in `package.json`, and makes `.env` from `template.env`
4. starts an empty git repository, unless the folder is already part of one
5. installs the packages, and makes the key for logins (`npm run key`)

With a name, a folder that has something in it is never changed. Names are in small letters: `my-app`, not `MyApp`.

### With the `chasi` command

```bash
npm install -g @rocketbean/create-chasi-ts
chasi init my-app
```

`chasi init .` uses the folder where you are. It has to be empty, except for what a new
repository starts with: `.git`, `.gitignore`, `README.md` and `LICENSE`. Those stay as they are.
Only your `.gitignore` gets the lines that it misses, below yours, so that git leaves out `.env` with the key for logins.

### Options

| Option | What it does |
|--------|--------------|
| `-y`, `--yes` | Ask nothing, and use the defaults |
| `--description <text>` | Short description |
| `--app-version <version>` | Version of your project (default: 1.0.0) |
| `--author <name>` | Author |
| `--email <email>` | Email of the author |
| `--chasi <version>` | Version of Chasi to start with (default: the newest) |
| `--no-install` | Do not install the packages |

In a script, where nobody can answer: `chasi init my-app --yes`. With `npm init`, put `--`
before the options: `npm init @rocketbean/chasi-ts my-app -- --yes`.

## Make files in a project

In the folder of the project:

```bash
npx chasi create Post -c -m
# created src/container/controllers/PostController.ts
# created src/container/models/Post.ts
```

The methods of a new controller are empty. Fill them in, and give them a route in
`src/container/http/chasi.ts`: `route.get("/posts", "PostController@list")`. Routes in `api.ts` start
with `/api` and need a login. In a new middleware, provider or event, a comment says where to add it.

| Option | Makes | File in `src/container` |
|--------|-------|-------------------------|
| `-c`, `--controller` | a controller | `controllers/PostController.ts` |
| `-m`, `--model` | a model | `models/Post.ts` |
| `-w`, `--middleware` | a middleware | `middlewares/Post.mw.ts` |
| `-p`, `--provider` | a service provider | `services/PostServiceProvider.ts` |
| `-e`, `--event` | an event | `events/PostEvent.ts` |

- It works in every folder of the project.
- `blog-post`, `blogPost` and `BlogPost` all become `BlogPost`.
- An ending that is there already is not added again: `UserController` stays `UserController`.
- `v1/Post` goes into the folder `v1`. Models can't have a folder, because Chasi would not load them.
- A file that exists is never changed. When one of the files exists, none is made.

## In scripts

The tool ends with code 0 only when everything worked. A failure gives code 1, and Ctrl+C
gives 130. Results go to stdout, and progress and errors to stderr. Set `NO_COLOR=1` for text
without colours.

## Work on this tool

```bash
npm install
npm test            # quick, needs no internet
npm run test:chasi  # makes, compiles and starts a real Chasi project
```

A rule for every change: it never writes or deletes anything outside what it made itself, and
it never ends with code 0 after a failure.

## License

ISC
