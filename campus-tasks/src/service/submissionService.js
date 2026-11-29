const { randomUUID } = require("crypto");
const { Submission } = require("../domain/Submission");
const { notFound, forbidden } = require("../domain/errors");

/** Use-cases контексту Submissions (залежить від Tasks лише через інтерфейс taskRepo.get). */
class SubmissionService {
  constructor(repo, taskRepo, clock = () => new Date()) {
    this.repo = repo;
    this.taskRepo = taskRepo;
    this.clock = clock;
  }

  #task(taskId) {
    const task = this.taskRepo.get(taskId);
    if (!task) throw notFound("TASK_NOT_FOUND", `Task ${taskId} not found`);
    return task;
  }

  /** Завдання, яким actor (викладач) керує, інакше 403. */
  #managedTask(actor, taskId) {
    if (!actor.isTeacher()) throw forbidden("TEACHER_ONLY", "Only teachers can do this");
    const task = this.#task(taskId);
    if (!task.isManagedBy(actor)) throw forbidden("NOT_TASK_OWNER", "Only the task author can do this");
    return task;
  }

  create(actor, input) {
    if (!actor.isStudent()) throw forbidden("STUDENT_ONLY", "Only students can submit solutions");
    Submission.validate(input);
    this.#task(input.taskId);
    return this.repo.insert(new Submission({
      id: "s-" + randomUUID().slice(0, 8),
      taskId: input.taskId,
      studentId: actor.id,
      studentName: actor.name,
      content: input.content,
      createdAt: this.clock().toISOString(),
    }));
  }

  /** Викладач-автор бачить усі розв'язки завдання, студент — лише власні. */
  listForTask(actor, taskId) {
    const task = this.#task(taskId);
    if (actor.isTeacher()) {
      if (!task.isManagedBy(actor)) throw forbidden("NOT_TASK_OWNER", "Only the task author can do this");
      return this.repo.listByTask(taskId);
    }
    return this.repo.listByTaskAndStudent(taskId, actor.id);
  }

  listMine(actor) {
    if (!actor.isStudent()) throw forbidden("STUDENT_ONLY", "Only students have their own submissions");
    return this.repo.listByStudent(actor.id);
  }

  /** Оцінювання (і переоцінювання) розв'язку викладачем-автором завдання. */
  grade(actor, submissionId, input) {
    if (!actor.isTeacher()) throw forbidden("TEACHER_ONLY", "Only teachers can grade");
    const sub = this.repo.get(submissionId);
    if (!sub) throw notFound("SUBMISSION_NOT_FOUND", `Submission ${submissionId} not found`);
    this.#managedTask(actor, sub.taskId);
    Submission.validateGrade(input);
    sub.applyGrade({ grade: input.grade, feedback: input.feedback ?? null, gradedBy: actor.id, at: this.clock().toISOString() });
    return this.repo.updateGrade(sub);
  }

  summary(actor, taskId) {
    this.#managedTask(actor, taskId);
    return { taskId, ...this.repo.summary(taskId) };
  }
}
module.exports = { SubmissionService };
