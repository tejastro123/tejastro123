<<<<<<< HEAD
<div align="center">

<img src="assets/hero-orbit.svg" alt="Mellimpudi Tejas: Physics × Computer Science. A Bloch sphere inside orbital rings." width="100%" />

**Physics and Computer Science at BITS Pilani, Hyderabad**
building quantum software, AI systems and scientific tools.

[Portfolio](https://tejas3806.lovable.app) ·
[LinkedIn](https://www.linkedin.com/in/mellimpudi-tejas) ·
[Email](mailto:tejas.mellimpudi@gmail.com) ·
[GitHub](https://github.com/tejastro123)

<img src="https://komarev.com/ghpvc/?username=tejastro123&style=flat-square&color=6d5dfc&label=PROFILE+VIEWS" alt="Profile views" />

</div>

> **Open to research internships and lab collaborations** in quantum software, computational physics and AI for science. I can show you working code, live demos and documented experiments, not just a plan. [Write to me](mailto:tejas.mellimpudi@gmail.com).

---

## The short version

A quantum program begins as an idea in someone's head and ends as a pulse on a chip. Between the two sits a stack most people never see: a language, a compiler, a simulator, a debugger, a link to real hardware.

I'm a physicist-in-training who learned to build software, and I'm building that stack one layer at a time. First a language and compiler ([QUCPL](https://github.com/tejastro123/MY-QUCPL)), then an IDE that lets you step through a circuit gate by gate and send it to IBM Quantum hardware ([QUICKIDE](https://github.com/tejastro123/QUICKIDE)). Alongside it, I study how intelligent systems and scientific data pipelines work, because the same habit applies everywhere: start from first principles, build the smallest working version, measure honestly, write it down.

---

## Goal and progress

**Goal:** become a research-oriented engineer who works across quantum computing, AI and computational science, and who can take an idea all the way from equations to a tool other people can use.

**How the pieces connect.** This is the path a program takes through the quantum tooling I've built:

```mermaid
flowchart LR
    A[QuCPL program] --> B[Parser and compiler]
    B --> C[OpenQASM 3.0]
    C --> D[Qiskit simulator<br/>ideal or noisy]
    C --> E[IBM Quantum hardware]
    D --> F[Statevector, histograms,<br/>circuit diagrams]
    E --> F
```

**Where things stand:**

| Track | What exists today | Status |
|---|---|---|
| Quantum language and compiler | QUCPL, with six weekly build stages, a final project, Bloch-sphere visuals, a teleportation demo and an OpenQASM converter | Built, [live demo](https://my-qucpl.vercel.app) |
| Quantum development environment | QUICKIDE 2.0, a full-stack IDE with gate-level debugging and IBM Quantum job submission | Built (v2.0) |
| Production AI backend | Prod-API-RAG | Public repository |
| Quantum experiments | Quantum-Projects | Public repository, growing |
| Vision, space energy, data, robotics | See [research tracks](#research-tracks) | Exploring |

---

## Featured work

### ⚛️ QUCPL: a quantum programming language and toolchain

A custom-designed language with a compiler, simulator, visualizer and OpenQASM interoperability. It grew out of a six-week build plan and a final project, and includes Bloch-sphere visualizations, a teleportation example and a format converter.

[Repository](https://github.com/tejastro123/MY-QUCPL) · [Live demo](https://my-qucpl.vercel.app)

---

### ⚡ QUICKIDE 2.0: an IDE for quantum circuits

A full-stack environment for writing, debugging, simulating and running quantum programs written in QuCPL.

- **Editor:** Monaco-based, with QuCPL syntax highlighting and gate-level autocomplete.
- **Debugger:** step through a circuit and inspect the statevector and amplitudes after each gate.
- **Simulation:** ideal or noisy (hardware-style noise models), with automatic transpilation to OpenQASM 3.0.
- **Hardware:** submit jobs to IBM Quantum processors and track results from a job dashboard.
- **Stack:** React · Node.js/Express · Flask with Qiskit · MongoDB · JWT authentication · Docker · GitHub Actions.

```
// A Bell state in QuCPL
qubit q0, q1;
qop h q0;
qop cx q0, q1;
measure q0, q1 -> c0, c1;
```

[Repository](https://github.com/tejastro123/QUICKIDE)

---

### 🧠 Prod-API-RAG: retrieval-augmented generation as an API

A production-oriented RAG service, focused on turning a language-model prototype into something that can be called, tested and deployed.

[Repository](https://github.com/tejastro123/Prod-API-RAG)

---

### 🔬 Quantum-Projects: a lab notebook in code

Circuits, algorithms and experiments collected in one place, added to as I learn.

[Repository](https://github.com/tejastro123/Quantum-Projects)

---

## Research tracks

These are directions I'm actively exploring. They are earlier-stage than the projects above, and I label them that way on purpose.

| Track | Question behind it | Status |
|---|---|---|
| **VisionPilot AI** | How far can a custom CNN go, and what do VGG, ResNet and MobileNet-style designs buy under limited GPU memory? | Exploring (PyTorch) |
| **Space-Based Solar Power** | What do wireless power transmission, rectenna arrays and energy conversion look like as a computational model? | Exploring |
| **NASA GPM IMERG** | Can daily satellite rainfall be turned into district-level statistics and anomalies for Telangana? | Exploring (NetCDF, Python) |
| **AetherAI** | How should tool-using agents and retrieval workflows be coordinated and observed? | Exploring |
| **ECG machine learning** | How reliably can signals be classified, and how should models be evaluated? | Exploring |
| **AURORA robotics** | Can a research mobile robot be developed simulation-first? | Exploring |

---

## The map

<div align="center">
<img src="assets/research-map.svg" alt="Computation at the centre, linked to artificial intelligence, quantum computing, scientific computing, systems engineering and space technology." width="100%" />
</div>

---

## Currently

- Extending the QUCPL and QUICKIDE toolchain
- Studying CNN architectures for VisionPilot AI
- Reproducing results from quantum algorithm papers
- Building a data pipeline for NASA IMERG rainfall products

---

## Toolkit

I choose tools to fit the problem. These are the ones my projects actually use.

<p>
<img src="https://skillicons.dev/icons?i=python,cpp,js,ts,pytorch,opencv,react,nodejs,fastapi,flask,mongodb,docker,git,github,linux,vercel&theme=dark" alt="Python, C++, JavaScript, TypeScript, PyTorch, OpenCV, React, Node.js, FastAPI, Flask, MongoDB, Docker, Git, GitHub, Linux, Vercel" />
</p>

`Qiskit` · `OpenQASM 3.0` · `NumPy` · `scikit-learn` · `NetCDF4` · `MATLAB` · `REST APIs` · `RAG` · `GitHub Actions`

---

## How I build

<div align="center">
<img src="assets/build-pipeline.svg" alt="Understand, model, implement, measure, document, then loop back to understand." width="100%" />
</div>

I value clear technical writing, reproducible experiments, useful abstractions and honest reporting of limitations.

---

## Research interests

- Quantum computing, quantum algorithms and compiler optimization
- Quantum machine learning and quantum information science
- Deep learning and efficient computer-vision systems
- AI-assisted scientific discovery
- Distributed systems and intelligent agent architectures
- High-performance and scientific computing
- Space-based energy systems and computational modelling

---

## GitHub activity

<div align="center">
<a href="https://github.com/tejastro123">
<img height="165" src="https://github-readme-stats.vercel.app/api?username=tejastro123&show_icons=true&hide_border=true&rank_icon=github&theme=transparent&title_color=8b7cff&icon_color=55d6be&text_color=c9d1d9&bg_color=00000000" alt="GitHub statistics" />
</a>
<a href="https://github.com/tejastro123">
<img height="165" src="https://github-readme-streak-stats.herokuapp.com/?user=tejastro123&hide_border=true&theme=transparent&background=00000000&ring=8b7cff&fire=55d6be&currStreakLabel=8b7cff&sideLabels=c9d1d9&dates=8b949e" alt="GitHub contribution streak" />
</a>

<img src="https://github-readme-stats.vercel.app/api/top-langs/?username=tejastro123&layout=donut-vertical&hide_border=true&theme=transparent&title_color=8b7cff&text_color=c9d1d9&bg_color=00000000&langs_count=8" height="190" alt="Most used languages" />

<img src="https://github-readme-activity-graph.vercel.app/graph?username=tejastro123&bg_color=00000000&color=c9d1d9&line=8b7cff&point=55d6be&area=true&hide_border=true" width="100%" alt="Contribution activity graph" />
</div>

---

## Let's build something meaningful

If you run a lab, lead a research group, or are building something at the edge of quantum, AI or scientific software, I'd like to hear from you. I'm looking for projects that pair strong fundamentals with real implementation, and I bring code that already runs.

<div align="center">

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/mellimpudi-tejas)
[![Email](https://img.shields.io/badge/Email-Contact-EA4335?style=for-the-badge&logo=gmail&logoColor=white)](mailto:tejas.mellimpudi@gmail.com)
[![Portfolio](https://img.shields.io/badge/Portfolio-Explore-6d5dfc?style=for-the-badge&logo=googlechrome&logoColor=white)](https://tejas3806.lovable.app)
[![GitHub](https://img.shields.io/badge/GitHub-Follow-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/tejastro123)

</div>

---

## Beyond the terminal

I also explain technical ideas and share space and science content.

[YouTube](https://www.youtube.com/@MELLIMPUDITEJAS-em9ed) · [Instagram @tejas_astro_x](https://www.instagram.com/tejas_astro_x/)

<div align="center">

*"The cosmos is within us. We are made of star-stuff."*
&mdash; Carl Sagan

</div>
=======

>>>>>>> 6cdb48a8a1f3477e88b781d4a29c88251212aa0e
