var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/data/mockData.ts
var MOCK_SETTINGS, MOCK_LEADS, MOCK_TEMPLATES;
var init_mockData = __esm({
  "server/data/mockData.ts"() {
    MOCK_SETTINGS = {
      userName: "Creator",
      userRole: "Software Engineer & Creator",
      userEmail: "",
      userPhone: "",
      userBio: "Building and shipping projects.",
      userSignature: "Best regards,\nCreator",
      instagramHandle: "",
      tiktokHandle: "",
      youtubeHandle: "",
      websiteUrl: "",
      defaultCountryCode: "PK",
      defaultCurrency: "PKR",
      defaultFollowUpTime: "10:00",
      cadenceDays: [2, 5, 10],
      goingColdDays: 7,
      theme: "light",
      reducedMotion: false
    };
    MOCK_LEADS = [];
    MOCK_TEMPLATES = [
      {
        id: "tpl-1",
        title: "First Reply (WhatsApp Warm)",
        category: "first_reply",
        channel: "WhatsApp",
        body: "Hi {{first_name}}! Thanks for reaching out regarding {{purpose}}. I\u2019d love to hear more about your goals and how we can work together. Are you free for a quick 10-minute chat this week?"
      },
      {
        id: "tpl-2",
        title: "48-Hour Follow-up (Friendly Check-in)",
        category: "follow_up",
        channel: "WhatsApp",
        body: "Hey {{first_name}}, just following up on our conversation about {{purpose}}. Let me know if you have any questions or if you would like me to prepare a quick outline for you!"
      },
      {
        id: "tpl-3",
        title: "1-Week Nudge (Gentle Touchpoint)",
        category: "nudge",
        channel: "WhatsApp",
        body: "Hi {{first_name}}, hope you\u2019re having a great week! Wanted to check in regarding {{purpose}}. No rush at all\u2014just let me know whenever you\u2019re ready to take the next step."
      },
      {
        id: "tpl-4",
        title: "Proposal Follow-up (Email)",
        category: "proposal",
        channel: "Email",
        subject: "Proposal & Next Steps for {{purpose}}",
        body: "Hi {{first_name}},\n\nI hope you had a chance to review the scope and proposal for {{purpose}}.\n\nHappy to hop on a quick call if you\u2019d like to tweak any details or discuss timelines.\n\nBest regards,\n{{my_name}}"
      },
      {
        id: "tpl-5",
        title: "Thank You & Onboarding Kickoff",
        category: "thank_you",
        channel: "WhatsApp",
        body: "Awesome to have you on board, {{first_name}}! Really excited to collaborate on {{purpose}}. I will send over our kickoff onboarding details shortly."
      }
    ];
  }
});

// server/modules/clients/client.model.ts
var client_model_exports = {};
__export(client_model_exports, {
  ClientModel: () => ClientModel,
  ClientRepository: () => ClientRepository,
  clientMongooseSchema: () => clientMongooseSchema
});
import mongoose, { Schema } from "mongoose";
var ClientPaymentSchema, RecurringServiceSchema, ClientWorkItemSchema, clientMongooseSchema, ClientModel, AVATAR_COLORS, inMemoryClients, normalizeClientDoc, ensureConnected, advanceDateByCycle, ClientRepository;
var init_client_model = __esm({
  "server/modules/clients/client.model.ts"() {
    init_db();
    ClientPaymentSchema = new Schema(
      {
        id: { type: String, required: true },
        amount: { type: Number, required: true },
        date: { type: String, required: true },
        type: {
          type: String,
          enum: [
            "down_payment",
            "partial_payment",
            "full_settlement",
            "recurring_hosting",
            "recurring_maintenance",
            "recurring_other",
            "maintenance_work"
          ],
          default: "partial_payment"
        },
        method: {
          type: String,
          enum: ["Bank Transfer", "JazzCash", "EasyPaisa", "Cash", "Wise", "Payoneer", "Stripe", "Other"],
          default: "Bank Transfer"
        },
        serviceId: { type: String },
        note: { type: String }
      },
      { _id: false }
    );
    RecurringServiceSchema = new Schema(
      {
        id: { type: String, required: true },
        title: { type: String, required: true },
        category: {
          type: String,
          enum: ["Hosting", "Maintenance", "Hosting + Maintenance", "Domain & SSL", "Retainer"],
          default: "Hosting"
        },
        amount: { type: Number, required: true },
        billingCycle: {
          type: String,
          enum: ["Monthly", "Quarterly", "Yearly"],
          default: "Monthly"
        },
        startDate: { type: String, required: true },
        nextDueDate: { type: String, required: true },
        subscriptionEndDate: { type: String, required: true },
        status: {
          type: String,
          enum: ["Active", "Paused", "Expired"],
          default: "Active"
        },
        notes: { type: String }
      },
      { _id: false }
    );
    ClientWorkItemSchema = new Schema(
      {
        id: { type: String, required: true },
        title: { type: String, required: true },
        category: {
          type: String,
          enum: ["Bug Fix", "Repair", "Enhancement", "Feature Update", "Maintenance", "Other"],
          default: "Bug Fix"
        },
        description: { type: String },
        amount: { type: Number, required: true },
        date: { type: String, required: true },
        status: {
          type: String,
          enum: ["Unpaid", "Paid"],
          default: "Unpaid"
        },
        paidAt: { type: String },
        paymentId: { type: String }
      },
      { _id: false }
    );
    clientMongooseSchema = new Schema(
      {
        id: { type: String, index: true },
        leadId: { type: String, index: true },
        fullName: { type: String, required: true },
        phoneNumber: { type: String, default: "" },
        email: { type: String },
        company: { type: String },
        softwareName: { type: String, default: "" },
        softwarePurpose: { type: String, default: "" },
        notes: { type: String, default: "" },
        deliveryStatus: {
          type: String,
          enum: ["In Progress", "Delivered", "Maintenance Only"],
          default: "In Progress"
        },
        deliveredAt: { type: String },
        currency: { type: String, default: "PKR" },
        hasProjectCredit: { type: Boolean, default: false },
        totalProjectAmount: { type: Number, default: 0 },
        creditDueDate: { type: String },
        payments: { type: [ClientPaymentSchema], default: [] },
        recurringServices: { type: [RecurringServiceSchema], default: [] },
        extraWork: { type: [ClientWorkItemSchema], default: [] },
        avatarColor: { type: String, default: "sky" },
        archived: { type: Boolean, default: false, index: true },
        createdAt: { type: String, required: true },
        updatedAt: { type: String, required: true }
      },
      {
        timestamps: false,
        strict: false,
        toJSON: {
          virtuals: true,
          transform: (_, ret) => {
            delete ret._id;
            delete ret.__v;
            return ret;
          }
        }
      }
    );
    ClientModel = mongoose.models.Client || mongoose.model("Client", clientMongooseSchema);
    AVATAR_COLORS = ["lavender", "sky", "mint", "peach", "butter", "rose"];
    inMemoryClients = [];
    normalizeClientDoc = (d) => ({
      ...d,
      id: d.id || d._id?.toString() || `client-${Date.now()}`,
      leadId: d.leadId,
      fullName: d.fullName || "Unnamed Client",
      phoneNumber: d.phoneNumber || "",
      email: d.email,
      company: d.company,
      softwareName: d.softwareName || "",
      softwarePurpose: d.softwarePurpose || "",
      notes: d.notes || "",
      deliveryStatus: d.deliveryStatus || "In Progress",
      deliveredAt: d.deliveredAt,
      currency: d.currency || "PKR",
      hasProjectCredit: Boolean(d.hasProjectCredit),
      totalProjectAmount: Number(d.totalProjectAmount || 0),
      creditDueDate: d.creditDueDate,
      payments: Array.isArray(d.payments) ? d.payments : [],
      recurringServices: Array.isArray(d.recurringServices) ? d.recurringServices : [],
      extraWork: Array.isArray(d.extraWork) ? d.extraWork : [],
      avatarColor: d.avatarColor || "sky",
      archived: Boolean(d.archived),
      createdAt: d.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
      updatedAt: d.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
    });
    ensureConnected = async () => {
      if (!isMongoConnected() && process.env.MONGODB_URI) {
        const { connectDatabase: connectDatabase2 } = await Promise.resolve().then(() => (init_db(), db_exports));
        await connectDatabase2();
      }
    };
    advanceDateByCycle = (dateStr, cycle) => {
      const base = dateStr ? new Date(dateStr) : /* @__PURE__ */ new Date();
      const safe = isNaN(base.getTime()) ? /* @__PURE__ */ new Date() : base;
      const next = new Date(safe);
      if (cycle === "Monthly") {
        next.setMonth(next.getMonth() + 1);
      } else if (cycle === "Quarterly") {
        next.setMonth(next.getMonth() + 3);
      } else if (cycle === "Yearly") {
        next.setFullYear(next.getFullYear() + 1);
      }
      return next.toISOString();
    };
    ClientRepository = class {
      static async getAll() {
        await ensureConnected();
        if (isMongoConnected()) {
          const docs = await ClientModel.find().lean();
          const normalized = docs.map(normalizeClientDoc);
          inMemoryClients = [...normalized];
          return normalized;
        }
        return [...inMemoryClients];
      }
      static async getById(id) {
        await ensureConnected();
        if (isMongoConnected()) {
          const query = mongoose.Types.ObjectId.isValid(id) ? { $or: [{ id }, { _id: id }] } : { id };
          const doc = await ClientModel.findOne(query).lean();
          if (!doc) return null;
          return normalizeClientDoc(doc);
        }
        const found = inMemoryClients.find((c) => c.id === id);
        return found ? { ...found } : null;
      }
      static async create(data) {
        await ensureConnected();
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const id = data.id || `client-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const randomColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
        const newClient = {
          id,
          leadId: data.leadId,
          fullName: data.fullName || "Unnamed Client",
          phoneNumber: data.phoneNumber || "",
          email: data.email,
          company: data.company,
          softwareName: data.softwareName || "",
          softwarePurpose: data.softwarePurpose || "",
          notes: data.notes || "",
          deliveryStatus: data.deliveryStatus || "In Progress",
          deliveredAt: data.deliveredAt,
          currency: data.currency || "PKR",
          hasProjectCredit: Boolean(data.hasProjectCredit),
          totalProjectAmount: Number(data.totalProjectAmount || 0),
          creditDueDate: data.creditDueDate,
          payments: Array.isArray(data.payments) ? data.payments.map((p, idx) => ({
            ...p,
            id: p.id || `pay-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
            amount: Number(p.amount),
            date: p.date || now
          })) : [],
          recurringServices: Array.isArray(data.recurringServices) ? data.recurringServices.map((s, idx) => ({
            ...s,
            id: s.id || `srv-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
            amount: Number(s.amount),
            startDate: s.startDate || now
          })) : [],
          extraWork: Array.isArray(data.extraWork) ? data.extraWork.map((w, idx) => ({
            ...w,
            id: w.id || `wrk-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
            amount: Number(w.amount || 0),
            date: w.date || now,
            status: w.status === "Paid" ? "Paid" : "Unpaid"
          })) : [],
          avatarColor: data.avatarColor || randomColor,
          archived: Boolean(data.archived),
          createdAt: data.createdAt || now,
          updatedAt: now
        };
        if (isMongoConnected()) {
          await ClientModel.findOneAndUpdate(
            { id: newClient.id },
            { $set: newClient },
            { upsert: true, new: true }
          );
        }
        inMemoryClients = [newClient, ...inMemoryClients.filter((c) => c.id !== newClient.id)];
        return newClient;
      }
      static async update(id, updates) {
        await ensureConnected();
        const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        const cleanUpdates = { ...updates, updatedAt };
        if (isMongoConnected()) {
          const query = mongoose.Types.ObjectId.isValid(id) ? { $or: [{ id }, { _id: id }] } : { id };
          const updated = await ClientModel.findOneAndUpdate(
            query,
            { $set: cleanUpdates },
            { new: true }
          ).lean();
          if (updated) {
            const normalized = normalizeClientDoc(updated);
            inMemoryClients = inMemoryClients.map((c) => c.id === id ? normalized : c);
            return normalized;
          }
          return null;
        }
        const idx = inMemoryClients.findIndex((c) => c.id === id);
        if (idx === -1) return null;
        inMemoryClients[idx] = { ...inMemoryClients[idx], ...cleanUpdates };
        return { ...inMemoryClients[idx] };
      }
      static async delete(id) {
        await ensureConnected();
        let deleted = false;
        if (isMongoConnected()) {
          const query = mongoose.Types.ObjectId.isValid(id) ? { $or: [{ id }, { _id: id }] } : { id };
          const res = await ClientModel.deleteOne(query);
          deleted = res.deletedCount > 0;
        }
        const lenBefore = inMemoryClients.length;
        inMemoryClients = inMemoryClients.filter((c) => c.id !== id);
        return deleted || inMemoryClients.length < lenBefore;
      }
      // Payments CRUD
      static async addPayment(clientId, payment) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const newPayment = {
          id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          amount: Number(payment.amount),
          date: payment.date || (/* @__PURE__ */ new Date()).toISOString(),
          type: payment.type || "partial_payment",
          method: payment.method || "Bank Transfer",
          serviceId: payment.serviceId,
          note: payment.note
        };
        return this.update(clientId, {
          payments: [newPayment, ...client.payments]
        });
      }
      static async updatePayment(clientId, paymentId, updates) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const nextPayments = client.payments.map(
          (p) => p.id === paymentId ? {
            ...p,
            ...updates,
            amount: updates.amount !== void 0 ? Number(updates.amount) : p.amount
          } : p
        );
        return this.update(clientId, { payments: nextPayments });
      }
      static async deletePayment(clientId, paymentId) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const nextPayments = client.payments.filter((p) => p.id !== paymentId);
        return this.update(clientId, { payments: nextPayments });
      }
      // Recurring Services CRUD
      static async addService(clientId, service) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const newService = {
          id: `srv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          title: service.title,
          category: service.category || "Hosting",
          amount: Number(service.amount),
          billingCycle: service.billingCycle || "Monthly",
          startDate: service.startDate || now,
          nextDueDate: service.nextDueDate || advanceDateByCycle(now, service.billingCycle || "Monthly"),
          subscriptionEndDate: service.subscriptionEndDate || service.nextDueDate || advanceDateByCycle(now, service.billingCycle || "Monthly"),
          status: service.status || "Active",
          notes: service.notes
        };
        return this.update(clientId, {
          recurringServices: [...client.recurringServices, newService]
        });
      }
      static async updateService(clientId, serviceId, updates) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const nextServices = client.recurringServices.map(
          (s) => s.id === serviceId ? {
            ...s,
            ...updates,
            amount: updates.amount !== void 0 ? Number(updates.amount) : s.amount
          } : s
        );
        return this.update(clientId, { recurringServices: nextServices });
      }
      static async deleteService(clientId, serviceId) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const nextServices = client.recurringServices.filter((s) => s.id !== serviceId);
        return this.update(clientId, { recurringServices: nextServices });
      }
      static async collectServicePayment(clientId, serviceId, options) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const service = client.recurringServices.find((s) => s.id === serviceId);
        if (!service) return null;
        const paymentType = service.category === "Hosting" ? "recurring_hosting" : service.category === "Maintenance" ? "recurring_maintenance" : "recurring_other";
        const newPayment = {
          id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          amount: options?.amount !== void 0 ? Number(options.amount) : service.amount,
          date: options?.date || (/* @__PURE__ */ new Date()).toISOString(),
          type: paymentType,
          method: options?.method || "Bank Transfer",
          serviceId: service.id,
          note: options?.note || `${service.title} - ${service.billingCycle} renewal`
        };
        const nextDueDate = advanceDateByCycle(service.nextDueDate, service.billingCycle);
        const subscriptionEndDate = advanceDateByCycle(
          service.subscriptionEndDate || service.nextDueDate,
          service.billingCycle
        );
        const nextServices = client.recurringServices.map(
          (s) => s.id === serviceId ? {
            ...s,
            nextDueDate,
            subscriptionEndDate,
            status: "Active"
          } : s
        );
        return this.update(clientId, {
          payments: [newPayment, ...client.payments],
          recurringServices: nextServices
        });
      }
      // Extra Maintenance / Bug Fix / Repair Work Items CRUD
      static async addWorkItem(clientId, item) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const status = item.status === "Paid" ? "Paid" : "Unpaid";
        const workId = `wrk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        let nextPayments = [...client.payments];
        let linkedPaymentId;
        if (status === "Paid" && Number(item.amount) > 0) {
          linkedPaymentId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          nextPayments = [
            {
              id: linkedPaymentId,
              amount: Number(item.amount),
              date: item.paidAt || now,
              type: "maintenance_work",
              method: "Bank Transfer",
              note: `${item.category || "Maintenance"}: ${item.title}`
            },
            ...nextPayments
          ];
        }
        const newWork = {
          id: workId,
          title: item.title,
          category: item.category || "Bug Fix",
          description: item.description,
          amount: Number(item.amount || 0),
          date: item.date || now,
          status,
          paidAt: status === "Paid" ? item.paidAt || now : void 0,
          paymentId: linkedPaymentId
        };
        const existingWork = Array.isArray(client.extraWork) ? client.extraWork : [];
        return this.update(clientId, {
          extraWork: [newWork, ...existingWork],
          payments: nextPayments
        });
      }
      static async updateWorkItem(clientId, workId, updates) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const existingWork = Array.isArray(client.extraWork) ? client.extraWork : [];
        const target = existingWork.find((w) => w.id === workId);
        if (!target) return null;
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const nextStatus = updates.status ?? target.status;
        const nextAmount = updates.amount !== void 0 ? Number(updates.amount) : target.amount;
        const nextTitle = updates.title !== void 0 ? updates.title : target.title;
        const nextCategory = updates.category !== void 0 ? updates.category : target.category;
        let nextPayments = [...client.payments];
        let paymentId = target.paymentId;
        let paidAt = target.paidAt;
        if (target.status !== "Paid" && nextStatus === "Paid" && nextAmount > 0) {
          paymentId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          paidAt = updates.paidAt || now;
          nextPayments = [
            {
              id: paymentId,
              amount: nextAmount,
              date: paidAt,
              type: "maintenance_work",
              method: "Bank Transfer",
              note: `${nextCategory}: ${nextTitle}`
            },
            ...nextPayments
          ];
        } else if (target.status === "Paid" && nextStatus === "Unpaid") {
          if (paymentId) {
            nextPayments = nextPayments.filter((p) => p.id !== paymentId);
          }
          paymentId = void 0;
          paidAt = void 0;
        } else if (nextStatus === "Paid" && paymentId) {
          nextPayments = nextPayments.map(
            (p) => p.id === paymentId ? { ...p, amount: nextAmount, note: `${nextCategory}: ${nextTitle}` } : p
          );
        }
        const nextWork = existingWork.map(
          (w) => w.id === workId ? {
            ...w,
            ...updates,
            amount: nextAmount,
            status: nextStatus,
            paidAt,
            paymentId
          } : w
        );
        return this.update(clientId, {
          extraWork: nextWork,
          payments: nextPayments
        });
      }
      static async deleteWorkItem(clientId, workId) {
        const client = await this.getById(clientId);
        if (!client) return null;
        const existingWork = Array.isArray(client.extraWork) ? client.extraWork : [];
        const target = existingWork.find((w) => w.id === workId);
        let nextPayments = [...client.payments];
        if (target?.paymentId) {
          nextPayments = nextPayments.filter((p) => p.id !== target.paymentId);
        }
        return this.update(clientId, {
          extraWork: existingWork.filter((w) => w.id !== workId),
          payments: nextPayments
        });
      }
    };
  }
});

// server/modules/templates/template.model.ts
var template_model_exports = {};
__export(template_model_exports, {
  TemplateModel: () => TemplateModel,
  TemplateRepository: () => TemplateRepository,
  templateMongooseSchema: () => templateMongooseSchema
});
import mongoose2, { Schema as Schema2 } from "mongoose";
var templateMongooseSchema, TemplateModel, inMemoryTemplates, TemplateRepository;
var init_template_model = __esm({
  "server/modules/templates/template.model.ts"() {
    init_db();
    init_mockData();
    templateMongooseSchema = new Schema2(
      {
        id: { type: String, required: true, unique: true, index: true },
        title: { type: String, required: true },
        category: {
          type: String,
          enum: ["first_reply", "follow_up", "proposal", "nudge", "thank_you", "close"],
          required: true
        },
        channel: {
          type: String,
          enum: ["WhatsApp", "Email"],
          default: "WhatsApp"
        },
        subject: { type: String },
        body: { type: String, required: true }
      },
      {
        timestamps: true,
        toJSON: {
          virtuals: true,
          transform: (_, ret) => {
            delete ret._id;
            delete ret.__v;
            return ret;
          }
        }
      }
    );
    TemplateModel = mongoose2.models.Template || mongoose2.model("Template", templateMongooseSchema);
    inMemoryTemplates = JSON.parse(JSON.stringify(MOCK_TEMPLATES));
    TemplateRepository = class {
      static async getAll() {
        if (isMongoConnected()) {
          const docs = await TemplateModel.find().lean();
          return docs.map((d) => ({ ...d, id: d.id || d._id?.toString() }));
        }
        return [...inMemoryTemplates];
      }
      static async getById(id) {
        if (isMongoConnected()) {
          const doc = await TemplateModel.findOne({ id }).lean();
          if (!doc) return null;
          return { ...doc, id: doc.id || doc._id?.toString() };
        }
        const found = inMemoryTemplates.find((t) => t.id === id);
        return found ? { ...found } : null;
      }
      static async create(templateData) {
        const id = templateData.id || `tpl-${Date.now()}`;
        const newTemplate = {
          id,
          title: templateData.title,
          category: templateData.category,
          channel: templateData.channel,
          subject: templateData.subject,
          body: templateData.body
        };
        if (isMongoConnected()) {
          await TemplateModel.create(newTemplate);
        } else {
          inMemoryTemplates.push(newTemplate);
        }
        return newTemplate;
      }
      static async update(id, updates) {
        if (isMongoConnected()) {
          const updated = await TemplateModel.findOneAndUpdate(
            { id },
            { $set: updates },
            { new: true }
          ).lean();
          if (!updated) return null;
          return { ...updated, id: updated.id || updated._id?.toString() };
        }
        const idx = inMemoryTemplates.findIndex((t) => t.id === id);
        if (idx === -1) return null;
        inMemoryTemplates[idx] = { ...inMemoryTemplates[idx], ...updates };
        return { ...inMemoryTemplates[idx] };
      }
      static async delete(id) {
        if (isMongoConnected()) {
          const res = await TemplateModel.deleteOne({ id });
          return res.deletedCount > 0;
        }
        const lenBefore = inMemoryTemplates.length;
        inMemoryTemplates = inMemoryTemplates.filter((t) => t.id !== id);
        return inMemoryTemplates.length < lenBefore;
      }
    };
  }
});

// server/modules/settings/settings.model.ts
var settings_model_exports = {};
__export(settings_model_exports, {
  SettingsModel: () => SettingsModel,
  SettingsRepository: () => SettingsRepository,
  settingsMongooseSchema: () => settingsMongooseSchema
});
import mongoose3, { Schema as Schema3 } from "mongoose";
var settingsMongooseSchema, SettingsModel, inMemorySettings, normalizeSettings, SettingsRepository;
var init_settings_model = __esm({
  "server/modules/settings/settings.model.ts"() {
    init_db();
    init_mockData();
    settingsMongooseSchema = new Schema3(
      {
        id: { type: String, default: "app_settings", unique: true },
        userName: { type: String, default: "Creator" },
        userRole: { type: String, default: "Software Engineer & Creator" },
        userEmail: { type: String, default: "" },
        userPhone: { type: String, default: "" },
        userBio: { type: String, default: "Building and shipping projects." },
        userSignature: { type: String, default: "Best regards,\nCreator" },
        instagramHandle: { type: String, default: "" },
        tiktokHandle: { type: String, default: "" },
        youtubeHandle: { type: String, default: "" },
        websiteUrl: { type: String, default: "" },
        defaultCountryCode: { type: String, default: "PK" },
        defaultCurrency: { type: String, default: "PKR" },
        defaultFollowUpTime: { type: String, default: "10:00" },
        cadenceDays: { type: [Number], default: [2, 5, 10] },
        goingColdDays: { type: Number, default: 7 },
        theme: { type: String, enum: ["light", "dark"], default: "light" },
        reducedMotion: { type: Boolean, default: false },
        pushNotificationsEnabled: { type: Boolean, default: true },
        emailNotificationsEnabled: { type: Boolean, default: true },
        remind2HoursBefore: { type: Boolean, default: true },
        remind1HourBefore: { type: Boolean, default: true },
        remind10MinBefore: { type: Boolean, default: true },
        remindAtTime: { type: Boolean, default: true },
        remindOverdue: { type: Boolean, default: true },
        // Custom Dynamic SMTP Settings
        smtpHost: { type: String, default: "" },
        smtpPort: { type: Number, default: 587 },
        smtpUser: { type: String, default: "" },
        smtpPass: { type: String, default: "" },
        smtpSecure: { type: Boolean, default: false },
        smtpFromEmail: { type: String, default: "" },
        smtpFromName: { type: String, default: "LeadDesk CRM" },
        // Custom WhatsApp Payment Reminder Templates
        defaultReminderLanguage: { type: String, enum: ["english", "roman_urdu"], default: "english" },
        reminderTemplateEnglish: { type: String, default: "" },
        reminderTemplateRomanUrdu: { type: String, default: "" }
      },
      {
        timestamps: true,
        strict: false,
        toJSON: {
          virtuals: true,
          transform: (_, ret) => {
            delete ret._id;
            delete ret.__v;
            return ret;
          }
        }
      }
    );
    SettingsModel = mongoose3.models.Settings || mongoose3.model("Settings", settingsMongooseSchema);
    inMemorySettings = { ...MOCK_SETTINGS };
    normalizeSettings = (doc) => ({
      userName: doc.userName || "Creator",
      userRole: doc.userRole || "",
      userEmail: doc.userEmail || "",
      userPhone: doc.userPhone || "",
      userBio: doc.userBio || "",
      userSignature: doc.userSignature || "",
      instagramHandle: doc.instagramHandle || "",
      tiktokHandle: doc.tiktokHandle || "",
      youtubeHandle: doc.youtubeHandle || "",
      websiteUrl: doc.websiteUrl || "",
      defaultCountryCode: doc.defaultCountryCode || "PK",
      defaultCurrency: doc.defaultCurrency || "PKR",
      defaultFollowUpTime: doc.defaultFollowUpTime || "10:00",
      cadenceDays: doc.cadenceDays || [2, 5, 10],
      goingColdDays: doc.goingColdDays || 7,
      theme: doc.theme || "light",
      reducedMotion: doc.reducedMotion || false,
      pushNotificationsEnabled: doc.pushNotificationsEnabled ?? true,
      emailNotificationsEnabled: doc.emailNotificationsEnabled ?? true,
      remind2HoursBefore: doc.remind2HoursBefore ?? true,
      remind1HourBefore: doc.remind1HourBefore ?? true,
      remind10MinBefore: doc.remind10MinBefore ?? true,
      remindAtTime: doc.remindAtTime ?? true,
      remindOverdue: doc.remindOverdue ?? true,
      smtpHost: doc.smtpHost || "",
      smtpPort: doc.smtpPort || 587,
      smtpUser: doc.smtpUser || "",
      smtpPass: doc.smtpPass || "",
      smtpSecure: Boolean(doc.smtpSecure),
      smtpFromEmail: doc.smtpFromEmail || "",
      smtpFromName: doc.smtpFromName || "LeadDesk CRM",
      defaultReminderLanguage: doc.defaultReminderLanguage === "roman_urdu" ? "roman_urdu" : "english",
      reminderTemplateEnglish: doc.reminderTemplateEnglish || "",
      reminderTemplateRomanUrdu: doc.reminderTemplateRomanUrdu || ""
    });
    SettingsRepository = class {
      static async get() {
        if (isMongoConnected()) {
          const doc = await SettingsModel.findOne({ id: "app_settings" }).lean();
          if (doc) {
            return normalizeSettings(doc);
          }
        }
        return { ...inMemorySettings };
      }
      static async update(updates) {
        if (isMongoConnected()) {
          const updated = await SettingsModel.findOneAndUpdate(
            { id: "app_settings" },
            { $set: updates },
            { new: true, upsert: true }
          ).lean();
          return normalizeSettings(updated);
        }
        inMemorySettings = { ...inMemorySettings, ...updates };
        return { ...inMemorySettings };
      }
    };
  }
});

// server/modules/notifications/push.model.ts
var push_model_exports = {};
__export(push_model_exports, {
  PushSubscriptionModel: () => PushSubscriptionModel,
  PushSubscriptionRepository: () => PushSubscriptionRepository,
  SentReminderModel: () => SentReminderModel,
  SentReminderRepository: () => SentReminderRepository,
  VapidKeyModel: () => VapidKeyModel,
  VapidKeyRepository: () => VapidKeyRepository
});
import mongoose4, { Schema as Schema4 } from "mongoose";
function parseDeviceLabel(ua = "") {
  const lower = ua.toLowerCase();
  const os = lower.includes("iphone") ? "iPhone" : lower.includes("ipad") ? "iPad" : lower.includes("android") ? "Android" : lower.includes("mac os") ? "Mac" : lower.includes("windows") ? "Windows" : lower.includes("linux") ? "Linux" : "Device";
  const browser = lower.includes("edg/") ? "Edge" : lower.includes("firefox") ? "Firefox" : lower.includes("chrome") && !lower.includes("edg/") ? "Chrome" : lower.includes("safari") && !lower.includes("chrome") ? "Safari" : "Browser";
  return `${os} \xB7 ${browser}`;
}
var pushSubscriptionSchema, vapidKeySchema, sentReminderSchema, PushSubscriptionModel, VapidKeyModel, SentReminderModel, inMemorySubscriptions, inMemorySentReminders, inMemoryVapidKeys, ensureConnected2, PushSubscriptionRepository, VapidKeyRepository, SentReminderRepository;
var init_push_model = __esm({
  "server/modules/notifications/push.model.ts"() {
    init_db();
    pushSubscriptionSchema = new Schema4(
      {
        endpoint: { type: String, required: true, unique: true, index: true },
        expirationTime: { type: Number, default: null },
        keys: {
          p256dh: { type: String, required: true },
          auth: { type: String, required: true }
        },
        userAgent: { type: String, default: "" },
        deviceLabel: { type: String, default: "Browser Device" },
        createdAt: { type: String, required: true },
        updatedAt: { type: String, required: true }
      },
      { timestamps: false, strict: false }
    );
    vapidKeySchema = new Schema4(
      {
        id: { type: String, required: true, unique: true, default: "default_vapid" },
        publicKey: { type: String, required: true },
        privateKey: { type: String, required: true },
        subject: { type: String, required: true },
        createdAt: { type: String, required: true }
      },
      { timestamps: false }
    );
    sentReminderSchema = new Schema4(
      {
        dedupeKey: { type: String, required: true, unique: true, index: true },
        sentAt: { type: String, required: true }
      },
      { timestamps: false }
    );
    PushSubscriptionModel = mongoose4.models.PushSubscription || mongoose4.model("PushSubscription", pushSubscriptionSchema);
    VapidKeyModel = mongoose4.models.VapidKey || mongoose4.model("VapidKey", vapidKeySchema);
    SentReminderModel = mongoose4.models.SentReminder || mongoose4.model("SentReminder", sentReminderSchema);
    inMemorySubscriptions = /* @__PURE__ */ new Map();
    inMemorySentReminders = /* @__PURE__ */ new Set();
    inMemoryVapidKeys = null;
    ensureConnected2 = async () => {
      if (!isMongoConnected() && process.env.MONGODB_URI) {
        const { connectDatabase: connectDatabase2 } = await Promise.resolve().then(() => (init_db(), db_exports));
        await connectDatabase2();
      }
    };
    PushSubscriptionRepository = class {
      static async upsert(sub) {
        await ensureConnected2();
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const record = {
          endpoint: sub.endpoint,
          expirationTime: sub.expirationTime ?? null,
          keys: {
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth
          },
          userAgent: sub.userAgent || "",
          deviceLabel: sub.deviceLabel || parseDeviceLabel(sub.userAgent),
          createdAt: inMemorySubscriptions.get(sub.endpoint)?.createdAt || now,
          updatedAt: now
        };
        if (isMongoConnected()) {
          await PushSubscriptionModel.findOneAndUpdate(
            { endpoint: record.endpoint },
            {
              $set: {
                expirationTime: record.expirationTime,
                keys: record.keys,
                userAgent: record.userAgent,
                deviceLabel: record.deviceLabel,
                updatedAt: now
              },
              $setOnInsert: {
                endpoint: record.endpoint,
                createdAt: now
              }
            },
            { upsert: true, new: true }
          );
        }
        inMemorySubscriptions.set(record.endpoint, record);
        return record;
      }
      static async getAll() {
        await ensureConnected2();
        if (isMongoConnected()) {
          const docs = await PushSubscriptionModel.find().lean();
          const normalized = docs.map((d) => ({
            endpoint: d.endpoint,
            expirationTime: d.expirationTime ?? null,
            keys: {
              p256dh: d.keys?.p256dh || "",
              auth: d.keys?.auth || ""
            },
            userAgent: d.userAgent || "",
            deviceLabel: d.deviceLabel || parseDeviceLabel(d.userAgent),
            createdAt: d.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
            updatedAt: d.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
          }));
          inMemorySubscriptions.clear();
          for (const item of normalized) {
            if (item.endpoint && item.keys.p256dh && item.keys.auth) {
              inMemorySubscriptions.set(item.endpoint, item);
            }
          }
          return Array.from(inMemorySubscriptions.values());
        }
        return Array.from(inMemorySubscriptions.values());
      }
      static async removeByEndpoint(endpoint) {
        await ensureConnected2();
        let removed = inMemorySubscriptions.delete(endpoint);
        if (isMongoConnected()) {
          const res = await PushSubscriptionModel.deleteOne({ endpoint });
          removed = removed || res.deletedCount > 0;
        }
        return removed;
      }
    };
    VapidKeyRepository = class {
      static async get() {
        await ensureConnected2();
        if (isMongoConnected()) {
          const doc = await VapidKeyModel.findOne({ id: "default_vapid" }).lean();
          if (doc && doc.publicKey && doc.privateKey) {
            inMemoryVapidKeys = {
              id: "default_vapid",
              publicKey: doc.publicKey,
              privateKey: doc.privateKey,
              subject: doc.subject || "mailto:notifications@leaddesk.app",
              createdAt: doc.createdAt || (/* @__PURE__ */ new Date()).toISOString()
            };
            return inMemoryVapidKeys;
          }
        }
        return inMemoryVapidKeys;
      }
      static async save(keys) {
        await ensureConnected2();
        const record = {
          id: "default_vapid",
          publicKey: keys.publicKey,
          privateKey: keys.privateKey,
          subject: keys.subject,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        if (isMongoConnected()) {
          await VapidKeyModel.findOneAndUpdate(
            { id: "default_vapid" },
            { $set: record },
            { upsert: true, new: true }
          );
        }
        inMemoryVapidKeys = record;
        return record;
      }
    };
    SentReminderRepository = class {
      static async hasSent(dedupeKey) {
        if (inMemorySentReminders.has(dedupeKey)) return true;
        await ensureConnected2();
        if (isMongoConnected()) {
          const exists = await SentReminderModel.exists({ dedupeKey });
          if (exists) {
            inMemorySentReminders.add(dedupeKey);
            return true;
          }
        }
        return false;
      }
      static async markSent(dedupeKey) {
        inMemorySentReminders.add(dedupeKey);
        await ensureConnected2();
        if (isMongoConnected()) {
          try {
            await SentReminderModel.updateOne(
              { dedupeKey },
              { $setOnInsert: { dedupeKey, sentAt: (/* @__PURE__ */ new Date()).toISOString() } },
              { upsert: true }
            );
          } catch {
          }
        }
      }
    };
  }
});

// server/config/db.ts
var db_exports = {};
__export(db_exports, {
  connectDatabase: () => connectDatabase,
  isMongoConnected: () => isMongoConnected
});
import mongoose5 from "mongoose";
async function autoSeedDatabase() {
  try {
    const { LeadModel: LeadModel2 } = await Promise.resolve().then(() => (init_lead_model(), lead_model_exports));
    const { ClientModel: ClientModel2 } = await Promise.resolve().then(() => (init_client_model(), client_model_exports));
    const { TemplateModel: TemplateModel2 } = await Promise.resolve().then(() => (init_template_model(), template_model_exports));
    const { SettingsModel: SettingsModel2 } = await Promise.resolve().then(() => (init_settings_model(), settings_model_exports));
    const { PushSubscriptionModel: PushSubscriptionModel2, VapidKeyModel: VapidKeyModel2, SentReminderModel: SentReminderModel2 } = await Promise.resolve().then(() => (init_push_model(), push_model_exports));
    await LeadModel2.createCollection().catch((e) => console.log("[Database] leads collection ready:", e.message));
    await ClientModel2.createCollection().catch((e) => console.log("[Database] clients collection ready:", e.message));
    await TemplateModel2.createCollection().catch((e) => console.log("[Database] templates collection ready:", e.message));
    await SettingsModel2.createCollection().catch((e) => console.log("[Database] settings collection ready:", e.message));
    await PushSubscriptionModel2.createCollection().catch(() => {
    });
    await VapidKeyModel2.createCollection().catch(() => {
    });
    await SentReminderModel2.createCollection().catch(() => {
    });
    const existingSettings = await SettingsModel2.findOne({ id: "app_settings" });
    if (!existingSettings) {
      console.log("[Database] Initializing profile settings in DB...");
      await SettingsModel2.create({ id: "app_settings", ...MOCK_SETTINGS });
    }
    const templatesCount = await TemplateModel2.countDocuments();
    if (templatesCount === 0 && MOCK_TEMPLATES.length > 0) {
      console.log("[Database] Seeding default outreach templates...");
      await TemplateModel2.insertMany(MOCK_TEMPLATES).catch(() => {
      });
    }
    const currentLeadsCount = await LeadModel2.countDocuments();
    console.log(`[Database] Collections ready. Current leads in database: ${currentLeadsCount}`);
  } catch (err) {
    console.error("[Database] Database initialization issue:", err);
  }
}
var cache, connectDatabase, isMongoConnected;
var init_db = __esm({
  "server/config/db.ts"() {
    init_mockData();
    cache = globalThis.mongooseCache || { conn: null, promise: null };
    globalThis.mongooseCache = cache;
    connectDatabase = async () => {
      if (mongoose5.connection.readyState === 1) {
        return true;
      }
      const mongoUri = process.env.MONGODB_URI;
      if (!mongoUri || mongoUri.trim() === "" || mongoUri.includes("YOUR_MONGODB_URI")) {
        console.log("[Database] No MONGODB_URI provided in environment. Running with unified in-memory mock repository.");
        return false;
      }
      if (cache.promise) {
        return cache.promise;
      }
      cache.promise = (async () => {
        try {
          let targetDbName = process.env.MONGODB_DB_NAME;
          if (!targetDbName) {
            try {
              const parsed = new URL(mongoUri.replace("mongodb+srv://", "http://").replace("mongodb://", "http://"));
              const path2 = parsed.pathname.replace(/^\//, "").split("?")[0];
              if (path2 && path2.length > 0) {
                targetDbName = path2;
              }
            } catch {
            }
          }
          if (!targetDbName) {
            targetDbName = "leaddesk";
          }
          console.log(`[Database] Connecting to MongoDB (target database: ${targetDbName})...`);
          await mongoose5.connect(mongoUri, {
            dbName: targetDbName,
            serverSelectionTimeoutMS: 5e3,
            connectTimeoutMS: 5e3,
            autoIndex: true
          });
          cache.conn = mongoose5;
          console.log(`[Database] Successfully connected to MongoDB database "${targetDbName}".`);
          await autoSeedDatabase();
          return true;
        } catch (error) {
          console.warn("[Database] MongoDB connection failed. Falling back gracefully to unified mock store:", error.message);
          cache.promise = null;
          return false;
        }
      })();
      return cache.promise;
    };
    isMongoConnected = () => mongoose5.connection.readyState === 1;
  }
});

// server/modules/leads/lead.model.ts
var lead_model_exports = {};
__export(lead_model_exports, {
  LeadModel: () => LeadModel,
  LeadRepository: () => LeadRepository,
  leadMongooseSchema: () => leadMongooseSchema
});
import mongoose6, { Schema as Schema5 } from "mongoose";
var InteractionSchema, leadMongooseSchema, LeadModel, inMemoryLeads, normalizeLeadDoc, ensureConnected3, LeadRepository;
var init_lead_model = __esm({
  "server/modules/leads/lead.model.ts"() {
    init_db();
    init_mockData();
    InteractionSchema = new Schema5(
      {
        id: { type: String, required: true },
        type: {
          type: String,
          enum: ["WhatsApp", "Email", "Call", "Meeting", "Note"],
          required: true
        },
        text: { type: String, required: true },
        timestamp: { type: String, required: true },
        channel: { type: String }
      },
      { _id: false }
    );
    leadMongooseSchema = new Schema5(
      {
        id: { type: String, index: true },
        fullName: { type: String, default: "" },
        whatsappNumber: { type: String, default: "", index: true },
        altPhone: { type: String },
        email: { type: String },
        instagramHandle: { type: String },
        tiktokHandle: { type: String },
        company: { type: String },
        city: { type: String },
        country: { type: String },
        source: {
          type: String,
          enum: ["WhatsApp", "TikTok", "Instagram", "YouTube", "LinkedIn", "X", "Facebook", "Email", "Referral", "Website", "Other"],
          default: "WhatsApp",
          index: true
        },
        sourceDetail: { type: String },
        referredBy: { type: String },
        firstContactAt: { type: String, required: true },
        purpose: {
          type: String,
          enum: ["Software project", "Consultation or mentoring", "Course or coaching", "Collaboration or sponsorship", "Job or hiring", "Question or support", "Other"],
          default: "Software project"
        },
        interestedIn: { type: String },
        estimatedValue: { type: Number, default: 0 },
        currency: { type: String, default: "PKR" },
        deadline: { type: String },
        summary: { type: String, default: "" },
        interactions: { type: [InteractionSchema], default: [] },
        stage: {
          type: String,
          enum: ["New", "Contacted", "Qualified", "Proposal sent", "Negotiation", "Won", "Lost"],
          default: "New",
          index: true
        },
        temperature: {
          type: String,
          enum: ["Hot", "Warm", "Cold"],
          default: "Warm",
          index: true
        },
        lostReason: { type: String },
        wonValue: { type: Number },
        closedAt: { type: String },
        nextFollowUpAt: { type: String, index: true },
        followUpChannel: {
          type: String,
          enum: ["WhatsApp", "Email", "Call", "DM"],
          default: "WhatsApp"
        },
        followUpNote: { type: String },
        reminder: {
          type: String,
          enum: ["at_time", "1h_before", "1d_before"],
          default: "at_time"
        },
        lastContactedAt: { type: String, required: true },
        followUpCount: { type: Number, default: 0 },
        tags: { type: [String], default: [] },
        createdAt: { type: String, required: true },
        updatedAt: { type: String, required: true },
        archived: { type: Boolean, default: false, index: true },
        avatarColor: { type: String, default: "mint" }
      },
      {
        timestamps: false,
        strict: false,
        toJSON: {
          virtuals: true,
          transform: (_, ret) => {
            delete ret._id;
            delete ret.__v;
            return ret;
          }
        }
      }
    );
    leadMongooseSchema.index({ stage: 1, nextFollowUpAt: 1 });
    leadMongooseSchema.index({ archived: 1, temperature: 1 });
    LeadModel = mongoose6.models.Lead || mongoose6.model("Lead", leadMongooseSchema);
    inMemoryLeads = JSON.parse(JSON.stringify(MOCK_LEADS));
    normalizeLeadDoc = (d) => ({
      ...d,
      id: d.id || d._id?.toString() || `lead-${Date.now()}`,
      fullName: d.fullName || d.name || "Unnamed Lead",
      whatsappNumber: d.whatsappNumber || d.phone || d.mobile || "",
      altPhone: d.altPhone,
      email: d.email || "",
      instagramHandle: d.instagramHandle,
      tiktokHandle: d.tiktokHandle,
      company: d.company,
      city: d.city,
      country: d.country,
      source: d.source || "WhatsApp",
      sourceDetail: d.sourceDetail,
      referredBy: d.referredBy,
      firstContactAt: d.firstContactAt || d.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
      purpose: d.purpose || d.subject || "Software project",
      interestedIn: d.interestedIn,
      estimatedValue: Number(d.estimatedValue || d.value || 0),
      currency: d.currency || "PKR",
      deadline: d.deadline,
      summary: d.summary || "",
      interactions: Array.isArray(d.interactions) ? d.interactions : [],
      stage: d.stage || d.status || "New",
      temperature: d.temperature || "Warm",
      lostReason: d.lostReason,
      wonValue: d.wonValue !== void 0 ? Number(d.wonValue) : void 0,
      closedAt: d.closedAt,
      nextFollowUpAt: d.nextFollowUpAt,
      followUpChannel: d.followUpChannel || "WhatsApp",
      followUpNote: d.followUpNote,
      reminder: d.reminder || "at_time",
      lastContactedAt: d.lastContactedAt || d.updatedAt || (/* @__PURE__ */ new Date()).toISOString(),
      followUpCount: Number(d.followUpCount || 0),
      tags: Array.isArray(d.tags) ? d.tags : [],
      createdAt: d.createdAt || d.created_at || (d._id?.getTimestamp ? d._id.getTimestamp().toISOString() : (/* @__PURE__ */ new Date()).toISOString()),
      updatedAt: d.updatedAt || d.updated_at || (/* @__PURE__ */ new Date()).toISOString(),
      archived: Boolean(d.archived),
      avatarColor: d.avatarColor || "mint"
    });
    ensureConnected3 = async () => {
      if (!isMongoConnected() && process.env.MONGODB_URI) {
        const { connectDatabase: connectDatabase2 } = await Promise.resolve().then(() => (init_db(), db_exports));
        await connectDatabase2();
      }
    };
    LeadRepository = class {
      static async getAll() {
        await ensureConnected3();
        if (isMongoConnected()) {
          let docs = await LeadModel.find().lean();
          if (docs.length === 0 && mongoose6.connection.client) {
            try {
              const currentDb = mongoose6.connection.db?.databaseName;
              const alternateDb = currentDb === "leaddeck" ? "leaddesk" : "leaddeck";
              const altCollection = mongoose6.connection.client.db(alternateDb).collection("leads");
              const altDocs = await altCollection.find({}).toArray();
              if (altDocs.length > 0) {
                console.log(`[Database] Auto-migrating ${altDocs.length} leads from alternate db "${alternateDb}" to "${currentDb}"...`);
                for (const altDoc of altDocs) {
                  const { _id, ...cleanDoc } = altDoc;
                  await LeadModel.updateOne({ id: cleanDoc.id }, { $set: cleanDoc }, { upsert: true });
                }
                docs = await LeadModel.find().lean();
              }
            } catch (err) {
              console.warn("[Database] Sync check warning:", err.message);
            }
          }
          const normalized = docs.map(normalizeLeadDoc);
          if (normalized.length > 0) {
            inMemoryLeads = [...normalized];
          }
          return normalized;
        }
        return [...inMemoryLeads];
      }
      static async getById(id) {
        await ensureConnected3();
        if (isMongoConnected()) {
          const query = mongoose6.Types.ObjectId.isValid(id) ? { $or: [{ id }, { _id: id }] } : { id };
          const doc = await LeadModel.findOne(query).lean();
          if (!doc) return null;
          return normalizeLeadDoc(doc);
        }
        const found = inMemoryLeads.find((l) => l.id === id);
        return found ? { ...found } : null;
      }
      static async create(leadData) {
        await ensureConnected3();
        const now = (/* @__PURE__ */ new Date()).toISOString();
        const id = leadData.id || `lead-${Date.now()}`;
        const newLead = {
          id,
          fullName: leadData.fullName || "",
          whatsappNumber: leadData.whatsappNumber || "",
          altPhone: leadData.altPhone,
          email: leadData.email,
          instagramHandle: leadData.instagramHandle,
          tiktokHandle: leadData.tiktokHandle,
          company: leadData.company,
          city: leadData.city,
          country: leadData.country,
          source: leadData.source || "WhatsApp",
          sourceDetail: leadData.sourceDetail,
          referredBy: leadData.referredBy,
          firstContactAt: leadData.firstContactAt || now,
          purpose: leadData.purpose || "Software project",
          interestedIn: leadData.interestedIn,
          estimatedValue: leadData.estimatedValue || 0,
          currency: leadData.currency || "PKR",
          deadline: leadData.deadline,
          summary: leadData.summary || "",
          interactions: leadData.interactions || [],
          stage: leadData.stage || "New",
          temperature: leadData.temperature || "Warm",
          lostReason: leadData.lostReason,
          wonValue: leadData.wonValue,
          closedAt: leadData.closedAt,
          nextFollowUpAt: leadData.nextFollowUpAt,
          followUpChannel: leadData.followUpChannel || "WhatsApp",
          followUpNote: leadData.followUpNote,
          reminder: leadData.reminder || "at_time",
          lastContactedAt: leadData.lastContactedAt || now,
          followUpCount: leadData.followUpCount || 0,
          tags: leadData.tags || [],
          createdAt: leadData.createdAt || now,
          updatedAt: now,
          archived: leadData.archived || false,
          avatarColor: leadData.avatarColor || "mint"
        };
        if (isMongoConnected()) {
          await LeadModel.findOneAndUpdate(
            { id: newLead.id },
            { $set: newLead },
            { upsert: true, new: true }
          );
          try {
            if (mongoose6.connection.client) {
              const currentDb = mongoose6.connection.db?.databaseName;
              const alternateDb = currentDb === "leaddeck" ? "leaddesk" : "leaddeck";
              await mongoose6.connection.client.db(alternateDb).collection("leads").updateOne({ id: newLead.id }, { $set: newLead }, { upsert: true });
            }
          } catch {
          }
        }
        inMemoryLeads = [newLead, ...inMemoryLeads.filter((l) => l.id !== newLead.id)];
        return newLead;
      }
      static async update(id, updates) {
        await ensureConnected3();
        const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        const cleanUpdates = { ...updates, updatedAt };
        if (isMongoConnected()) {
          const query = mongoose6.Types.ObjectId.isValid(id) ? { $or: [{ id }, { _id: id }] } : { id };
          const updated = await LeadModel.findOneAndUpdate(
            query,
            { $set: cleanUpdates },
            { new: true }
          ).lean();
          try {
            if (mongoose6.connection.client) {
              const currentDb = mongoose6.connection.db?.databaseName;
              const alternateDb = currentDb === "leaddeck" ? "leaddesk" : "leaddeck";
              await mongoose6.connection.client.db(alternateDb).collection("leads").updateOne(query, { $set: cleanUpdates });
            }
          } catch {
          }
          if (updated) {
            const normalized = normalizeLeadDoc(updated);
            inMemoryLeads = inMemoryLeads.map((l) => l.id === id ? normalized : l);
            return normalized;
          }
          return null;
        }
        const index = inMemoryLeads.findIndex((l) => l.id === id);
        if (index === -1) return null;
        inMemoryLeads[index] = { ...inMemoryLeads[index], ...cleanUpdates };
        return { ...inMemoryLeads[index] };
      }
      static async delete(id) {
        await ensureConnected3();
        let deleted = false;
        if (isMongoConnected()) {
          const query = mongoose6.Types.ObjectId.isValid(id) ? { $or: [{ id }, { _id: id }] } : { id };
          const res = await LeadModel.deleteOne(query);
          try {
            if (mongoose6.connection.client) {
              const currentDb = mongoose6.connection.db?.databaseName;
              const alternateDb = currentDb === "leaddeck" ? "leaddesk" : "leaddeck";
              await mongoose6.connection.client.db(alternateDb).collection("leads").deleteOne(query);
            }
          } catch {
          }
          deleted = res.deletedCount > 0;
        }
        const initialLen = inMemoryLeads.length;
        inMemoryLeads = inMemoryLeads.filter((l) => l.id !== id);
        return deleted || inMemoryLeads.length < initialLen;
      }
      static async bulkDelete(ids) {
        await ensureConnected3();
        let deletedCount = 0;
        if (isMongoConnected()) {
          const res = await LeadModel.deleteMany({ id: { $in: ids } });
          try {
            if (mongoose6.connection.client) {
              const currentDb = mongoose6.connection.db?.databaseName;
              const alternateDb = currentDb === "leaddeck" ? "leaddesk" : "leaddeck";
              await mongoose6.connection.client.db(alternateDb).collection("leads").deleteMany({ id: { $in: ids } });
            }
          } catch {
          }
          deletedCount = res.deletedCount || 0;
        }
        const countBefore = inMemoryLeads.length;
        inMemoryLeads = inMemoryLeads.filter((l) => !ids.includes(l.id));
        return deletedCount || countBefore - inMemoryLeads.length;
      }
      static async logInteraction(leadId, interaction, nextFollowUpAt) {
        const lead = await this.getById(leadId);
        if (!lead) return null;
        const newInteraction = {
          id: `int-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          type: interaction.type,
          text: interaction.text,
          timestamp: interaction.timestamp || (/* @__PURE__ */ new Date()).toISOString(),
          channel: interaction.channel
        };
        const updates = {
          interactions: [...lead.interactions, newInteraction],
          lastContactedAt: newInteraction.timestamp,
          followUpCount: (lead.followUpCount || 0) + 1
        };
        if (nextFollowUpAt !== void 0) {
          updates.nextFollowUpAt = nextFollowUpAt;
        }
        return this.update(leadId, updates);
      }
      static async updateInteraction(leadId, interactionId, updates) {
        const lead = await this.getById(leadId);
        if (!lead) return null;
        const nextInteractions = lead.interactions.map(
          (item) => item.id === interactionId ? { ...item, ...updates } : item
        );
        return this.update(leadId, { interactions: nextInteractions });
      }
      static async deleteInteraction(leadId, interactionId) {
        const lead = await this.getById(leadId);
        if (!lead) return null;
        const nextInteractions = lead.interactions.filter((item) => item.id !== interactionId);
        return this.update(leadId, {
          interactions: nextInteractions,
          followUpCount: Math.max(0, nextInteractions.length)
        });
      }
      static async resetToMock() {
        if (isMongoConnected()) {
          await LeadModel.deleteMany({});
          await LeadModel.insertMany(MOCK_LEADS);
        }
        inMemoryLeads = JSON.parse(JSON.stringify(MOCK_LEADS));
      }
    };
  }
});

// server/app.ts
import express from "express";

// server/modules/leads/lead.routes.ts
import { Router } from "express";

// server/modules/leads/lead.controller.ts
init_lead_model();
var isDueToday = (dateStr) => {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const now = /* @__PURE__ */ new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
};
var isGoingCold = (lastContactedAt, days = 7) => {
  if (!lastContactedAt) return false;
  const lastTime = new Date(lastContactedAt).getTime();
  const diffDays = (Date.now() - lastTime) / (1e3 * 60 * 60 * 24);
  return diffDays >= days;
};
var getLeads = async (req, res, next) => {
  try {
    const {
      source,
      stage,
      temperature,
      railFilter,
      preset,
      search,
      sortField = "nextFollowUp",
      sortOrder = "asc",
      archived = "false"
    } = req.query;
    let leads = await LeadRepository.getAll();
    const isArchivedFilter = archived === "true";
    leads = leads.filter((l) => Boolean(l.archived) === isArchivedFilter);
    if (railFilter && railFilter !== "ALL") {
      const rf = String(railFilter).toUpperCase();
      leads = leads.filter((l) => {
        if (rf === "DUE_TODAY") return isDueToday(l.nextFollowUpAt);
        if (rf === "HOT") return l.temperature === "Hot";
        if (rf === "WHATSAPP") return l.source === "WhatsApp";
        if (rf === "INSTAGRAM") return l.source === "Instagram";
        if (rf === "TIKTOK") return l.source === "TikTok";
        if (rf === "WON") return l.stage === "Won";
        return true;
      });
    }
    if (preset && preset !== "all") {
      leads = leads.filter((l) => {
        if (preset === "due_today") return isDueToday(l.nextFollowUpAt);
        if (preset === "hot") return l.temperature === "Hot";
        if (preset === "whatsapp") return l.source === "WhatsApp";
        if (preset === "high_ticket") return (l.estimatedValue || 0) >= 3e3;
        if (preset === "going_cold") return isGoingCold(l.lastContactedAt, 7);
        if (preset === "won") return l.stage === "Won";
        return true;
      });
    }
    if (source && source !== "all") {
      leads = leads.filter((l) => l.source === source);
    }
    if (stage && stage !== "all") {
      leads = leads.filter((l) => l.stage === stage);
    }
    if (temperature && temperature !== "all") {
      leads = leads.filter((l) => l.temperature === temperature);
    }
    if (search && typeof search === "string" && search.trim() !== "") {
      const q = search.trim().toLowerCase();
      leads = leads.filter((l) => {
        const matchesName = (l.fullName || "").toLowerCase().includes(q);
        const matchesPhone = (l.whatsappNumber || "").includes(q);
        const matchesCompany = (l.company || "").toLowerCase().includes(q);
        const matchesSummary = (l.summary || "").toLowerCase().includes(q);
        const matchesTags = (l.tags || []).some((t) => t.toLowerCase().includes(q));
        return matchesName || matchesPhone || matchesCompany || matchesSummary || matchesTags;
      });
    }
    leads.sort((a, b) => {
      const orderMultiplier = sortOrder === "desc" ? -1 : 1;
      if (sortField === "value") {
        return ((a.estimatedValue || 0) - (b.estimatedValue || 0)) * orderMultiplier;
      }
      if (sortField === "createdAt") {
        return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * orderMultiplier;
      }
      const timeA = a.nextFollowUpAt ? new Date(a.nextFollowUpAt).getTime() : Infinity;
      const timeB = b.nextFollowUpAt ? new Date(b.nextFollowUpAt).getTime() : Infinity;
      return (timeA - timeB) * orderMultiplier;
    });
    res.json({ success: true, count: leads.length, data: leads });
  } catch (error) {
    next(error);
  }
};
var getLeadById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const lead = await LeadRepository.getById(id);
    if (!lead) {
      res.status(404).json({ success: false, message: `Lead with ID ${id} not found.` });
      return;
    }
    res.json({ success: true, data: lead });
  } catch (error) {
    next(error);
  }
};
var createLead = async (req, res, next) => {
  try {
    const leadData = req.body;
    if (!leadData.whatsappNumber || leadData.whatsappNumber.trim() === "") {
      res.status(400).json({ success: false, message: "WhatsApp number is required." });
      return;
    }
    const created = await LeadRepository.create(leadData);
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    next(error);
  }
};
var updateLead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const updated = await LeadRepository.update(id, updates);
    if (!updated) {
      res.status(404).json({ success: false, message: `Lead with ID ${id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var deleteLead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await LeadRepository.delete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: `Lead with ID ${id} not found.` });
      return;
    }
    res.json({ success: true, message: `Lead ${id} successfully deleted.` });
  } catch (error) {
    next(error);
  }
};
var bulkDeleteLeads = async (req, res, next) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, message: "Array of lead IDs is required." });
      return;
    }
    const count = await LeadRepository.bulkDelete(ids);
    res.json({ success: true, count, message: `Deleted ${count} leads.` });
  } catch (error) {
    next(error);
  }
};
var logInteraction = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { interaction, nextFollowUpAt } = req.body;
    if (!interaction || !interaction.text) {
      res.status(400).json({ success: false, message: "Interaction text and details are required." });
      return;
    }
    const updatedLead = await LeadRepository.logInteraction(id, interaction, nextFollowUpAt);
    if (!updatedLead) {
      res.status(404).json({ success: false, message: `Lead with ID ${id} not found.` });
      return;
    }
    res.json({ success: true, data: updatedLead });
  } catch (error) {
    next(error);
  }
};
var updateInteraction = async (req, res, next) => {
  try {
    const { id, interactionId } = req.params;
    const { type, text, timestamp } = req.body;
    if (!text || !String(text).trim()) {
      res.status(400).json({ success: false, message: "Interaction text is required." });
      return;
    }
    const updatedLead = await LeadRepository.updateInteraction(id, interactionId, {
      ...type ? { type } : {},
      text: String(text).trim(),
      ...timestamp ? { timestamp } : {}
    });
    if (!updatedLead) {
      res.status(404).json({ success: false, message: `Lead with ID ${id} not found.` });
      return;
    }
    res.json({ success: true, data: updatedLead });
  } catch (error) {
    next(error);
  }
};
var deleteInteraction = async (req, res, next) => {
  try {
    const { id, interactionId } = req.params;
    const updatedLead = await LeadRepository.deleteInteraction(id, interactionId);
    if (!updatedLead) {
      res.status(404).json({ success: false, message: `Lead with ID ${id} not found.` });
      return;
    }
    res.json({ success: true, data: updatedLead });
  } catch (error) {
    next(error);
  }
};
var resetToMock = async (_req, res, next) => {
  try {
    await LeadRepository.resetToMock();
    const leads = await LeadRepository.getAll();
    res.json({ success: true, count: leads.length, message: "Reset to unified mockData successfully.", data: leads });
  } catch (error) {
    next(error);
  }
};

// server/modules/leads/lead.routes.ts
var router = Router();
router.get("/", getLeads);
router.post("/", createLead);
router.post("/bulk-delete", bulkDeleteLeads);
router.post("/reset", resetToMock);
router.get("/:id", getLeadById);
router.put("/:id", updateLead);
router.delete("/:id", deleteLead);
router.post("/:id/interactions", logInteraction);
router.put("/:id/interactions/:interactionId", updateInteraction);
router.delete("/:id/interactions/:interactionId", deleteInteraction);
var lead_routes_default = router;

// server/modules/clients/client.routes.ts
import { Router as Router2 } from "express";

// server/modules/clients/client.controller.ts
init_client_model();
var getClients = async (_req, res, next) => {
  try {
    const clients = await ClientRepository.getAll();
    res.json({ success: true, count: clients.length, data: clients });
  } catch (error) {
    next(error);
  }
};
var getClientById = async (req, res, next) => {
  try {
    const client = await ClientRepository.getById(req.params.id);
    if (!client) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: client });
  } catch (error) {
    next(error);
  }
};
var createClient = async (req, res, next) => {
  try {
    const data = req.body;
    if (!data.fullName || data.fullName.trim() === "") {
      res.status(400).json({ success: false, message: "Client full name is required." });
      return;
    }
    const created = await ClientRepository.create(data);
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    next(error);
  }
};
var updateClient = async (req, res, next) => {
  try {
    const updated = await ClientRepository.update(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var deleteClient = async (req, res, next) => {
  try {
    const deleted = await ClientRepository.delete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, message: `Client ${req.params.id} deleted.` });
  } catch (error) {
    next(error);
  }
};
var addPayment = async (req, res, next) => {
  try {
    const { amount } = req.body;
    if (amount === void 0 || isNaN(Number(amount)) || Number(amount) <= 0) {
      res.status(400).json({ success: false, message: "Valid positive payment amount is required." });
      return;
    }
    const updated = await ClientRepository.addPayment(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.status(201).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var updatePayment = async (req, res, next) => {
  try {
    const updated = await ClientRepository.updatePayment(
      req.params.id,
      req.params.paymentId,
      req.body
    );
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var deletePayment = async (req, res, next) => {
  try {
    const updated = await ClientRepository.deletePayment(req.params.id, req.params.paymentId);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var addService = async (req, res, next) => {
  try {
    const { title, amount } = req.body;
    if (!title || amount === void 0 || isNaN(Number(amount))) {
      res.status(400).json({ success: false, message: "Service title and amount are required." });
      return;
    }
    const updated = await ClientRepository.addService(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.status(201).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var updateService = async (req, res, next) => {
  try {
    const updated = await ClientRepository.updateService(
      req.params.id,
      req.params.serviceId,
      req.body
    );
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var deleteService = async (req, res, next) => {
  try {
    const updated = await ClientRepository.deleteService(req.params.id, req.params.serviceId);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var collectServicePayment = async (req, res, next) => {
  try {
    const updated = await ClientRepository.collectServicePayment(
      req.params.id,
      req.params.serviceId,
      req.body
    );
    if (!updated) {
      res.status(404).json({ success: false, message: "Client or recurring service not found." });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var addWorkItem = async (req, res, next) => {
  try {
    const { title, amount } = req.body;
    if (!title || String(title).trim() === "" || amount === void 0 || isNaN(Number(amount)) || Number(amount) < 0) {
      res.status(400).json({ success: false, message: "Work title and valid amount are required." });
      return;
    }
    const updated = await ClientRepository.addWorkItem(req.params.id, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: `Client ${req.params.id} not found.` });
      return;
    }
    res.status(201).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var updateWorkItem = async (req, res, next) => {
  try {
    const updated = await ClientRepository.updateWorkItem(req.params.id, req.params.workId, req.body);
    if (!updated) {
      res.status(404).json({ success: false, message: "Client or work entry not found." });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var deleteWorkItem = async (req, res, next) => {
  try {
    const updated = await ClientRepository.deleteWorkItem(req.params.id, req.params.workId);
    if (!updated) {
      res.status(404).json({ success: false, message: "Client or work entry not found." });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// server/modules/clients/client.routes.ts
var router2 = Router2();
router2.get("/", getClients);
router2.post("/", createClient);
router2.get("/:id", getClientById);
router2.put("/:id", updateClient);
router2.delete("/:id", deleteClient);
router2.post("/:id/payments", addPayment);
router2.put("/:id/payments/:paymentId", updatePayment);
router2.delete("/:id/payments/:paymentId", deletePayment);
router2.post("/:id/services", addService);
router2.put("/:id/services/:serviceId", updateService);
router2.delete("/:id/services/:serviceId", deleteService);
router2.post("/:id/services/:serviceId/collect", collectServicePayment);
router2.post("/:id/work", addWorkItem);
router2.put("/:id/work/:workId", updateWorkItem);
router2.delete("/:id/work/:workId", deleteWorkItem);
var client_routes_default = router2;

// server/modules/templates/template.routes.ts
import { Router as Router3 } from "express";

// server/modules/templates/template.controller.ts
init_template_model();
var getTemplates = async (_req, res, next) => {
  try {
    const templates = await TemplateRepository.getAll();
    res.json({ success: true, count: templates.length, data: templates });
  } catch (error) {
    next(error);
  }
};
var getTemplateById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const template = await TemplateRepository.getById(id);
    if (!template) {
      res.status(404).json({ success: false, message: `Template ${id} not found.` });
      return;
    }
    res.json({ success: true, data: template });
  } catch (error) {
    next(error);
  }
};
var createTemplate = async (req, res, next) => {
  try {
    const { title, category, channel, body, subject } = req.body;
    if (!title || !category || !body) {
      res.status(400).json({ success: false, message: "Title, category, and body are required." });
      return;
    }
    const created = await TemplateRepository.create({
      title,
      category,
      channel: channel || "WhatsApp",
      body,
      subject
    });
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    next(error);
  }
};
var updateTemplate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const updated = await TemplateRepository.update(id, updates);
    if (!updated) {
      res.status(404).json({ success: false, message: `Template ${id} not found.` });
      return;
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
var deleteTemplate = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await TemplateRepository.delete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: `Template ${id} not found.` });
      return;
    }
    res.json({ success: true, message: `Template ${id} deleted.` });
  } catch (error) {
    next(error);
  }
};

// server/modules/templates/template.routes.ts
var router3 = Router3();
router3.get("/", getTemplates);
router3.post("/", createTemplate);
router3.get("/:id", getTemplateById);
router3.put("/:id", updateTemplate);
router3.delete("/:id", deleteTemplate);
var template_routes_default = router3;

// server/modules/settings/settings.routes.ts
import { Router as Router4 } from "express";

// server/modules/settings/settings.controller.ts
init_settings_model();
var getSettings = async (_req, res, next) => {
  try {
    const settings = await SettingsRepository.get();
    res.json({ success: true, data: settings });
  } catch (error) {
    next(error);
  }
};
var updateSettings = async (req, res, next) => {
  try {
    const updates = req.body;
    const updated = await SettingsRepository.update(updates);
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

// server/modules/settings/settings.routes.ts
var router4 = Router4();
router4.get("/", getSettings);
router4.put("/", updateSettings);
var settings_routes_default = router4;

// server/modules/analytics/analytics.routes.ts
import { Router as Router5 } from "express";

// server/modules/analytics/analytics.controller.ts
init_lead_model();
var getAnalyticsSummary = async (_req, res, next) => {
  try {
    const leads = (await LeadRepository.getAll()).filter((l) => !l.archived);
    const now = /* @__PURE__ */ new Date();
    const todayStr = now.toISOString().slice(0, 10);
    let dueTodayCount = 0;
    let overdueCount = 0;
    let totalWonValue = 0;
    let wonCount = 0;
    let lostCount = 0;
    let pipelineValue = 0;
    let hotCount = 0;
    let warmCount = 0;
    let coldCount = 0;
    const sourceCounts = {
      WhatsApp: 0,
      TikTok: 0,
      Instagram: 0,
      YouTube: 0,
      LinkedIn: 0,
      X: 0,
      Facebook: 0,
      Email: 0,
      Referral: 0,
      Website: 0,
      Other: 0
    };
    const contentAttributionMap = {};
    leads.forEach((lead) => {
      if (lead.nextFollowUpAt) {
        const leadDateStr = lead.nextFollowUpAt.slice(0, 10);
        const leadTime = new Date(lead.nextFollowUpAt).getTime();
        if (leadTime < now.getTime() && leadDateStr !== todayStr) {
          overdueCount++;
        } else if (leadDateStr === todayStr) {
          dueTodayCount++;
        }
      }
      if (lead.stage === "Won") {
        wonCount++;
        totalWonValue += lead.wonValue || lead.estimatedValue || 0;
      } else if (lead.stage === "Lost") {
        lostCount++;
      } else {
        pipelineValue += lead.estimatedValue || 0;
      }
      if (lead.temperature === "Hot") hotCount++;
      else if (lead.temperature === "Warm") warmCount++;
      else if (lead.temperature === "Cold") coldCount++;
      if (lead.source in sourceCounts) {
        sourceCounts[lead.source]++;
      }
      if (lead.sourceDetail && lead.sourceDetail.trim() !== "") {
        const key = lead.sourceDetail.trim();
        if (!contentAttributionMap[key]) {
          contentAttributionMap[key] = { count: 0, wonCount: 0, wonValue: 0 };
        }
        contentAttributionMap[key].count++;
        if (lead.stage === "Won") {
          contentAttributionMap[key].wonCount++;
          contentAttributionMap[key].wonValue += lead.wonValue || lead.estimatedValue || 0;
        }
      }
    });
    const closedCount = wonCount + lostCount;
    const conversionRate = closedCount > 0 ? wonCount / closedCount * 100 : wonCount / (leads.length || 1) * 100;
    const topContent = Object.entries(contentAttributionMap).map(([title, data]) => ({ title, ...data })).sort((a, b) => b.count - a.count).slice(0, 5);
    res.json({
      success: true,
      data: {
        totalLeads: leads.length,
        followUpsDue: dueTodayCount + overdueCount,
        dueTodayCount,
        overdueCount,
        wonCount,
        lostCount,
        conversionRate: Math.round(conversionRate * 10) / 10,
        totalWonValue,
        pipelineValue,
        hotCount,
        warmCount,
        coldCount,
        sourceBreakdown: sourceCounts,
        topContent
      }
    });
  } catch (error) {
    next(error);
  }
};

// server/modules/analytics/analytics.routes.ts
var router5 = Router5();
router5.get("/summary", getAnalyticsSummary);
var analytics_routes_default = router5;

// server/modules/notifications/notification.routes.ts
import { Router as Router6 } from "express";

// server/modules/notifications/notification.controller.ts
init_settings_model();

// server/modules/notifications/email.service.ts
init_settings_model();
import nodemailer from "nodemailer";
async function createTransporter(customConfig) {
  let config = customConfig;
  if (!config || !config.host || !config.user) {
    try {
      const dbSettings = await SettingsRepository.get();
      if (dbSettings.smtpHost && dbSettings.smtpUser) {
        config = {
          host: dbSettings.smtpHost,
          port: dbSettings.smtpPort || 587,
          user: dbSettings.smtpUser,
          pass: dbSettings.smtpPass || "",
          secure: dbSettings.smtpSecure || false,
          fromEmail: dbSettings.smtpFromEmail || dbSettings.smtpUser,
          fromName: dbSettings.smtpFromName || "LeadDesk CRM"
        };
      }
    } catch {
    }
  }
  if (config && config.host && config.user && config.pass) {
    const isPort465 = Number(config.port) === 465;
    const isSecure = config.secure !== void 0 ? Boolean(config.secure) : isPort465;
    const transporter = nodemailer.createTransport({
      host: config.host.trim(),
      port: Number(config.port) || 587,
      secure: isSecure,
      auth: {
        user: config.user.trim(),
        pass: config.pass.trim()
      }
    });
    const senderEmail = config.fromEmail?.trim() || config.user.trim();
    const senderName = config.fromName?.trim() || "LeadDesk CRM";
    const fromAddress = `"${senderName}" <${senderEmail}>`;
    return { transporter, fromAddress, isTestAccount: false };
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const isPort465 = process.env.SMTP_PORT === "465";
    const isSecure = process.env.SMTP_SECURE === "true" || isPort465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: isSecure,
      auth: {
        user: process.env.SMTP_USER.trim(),
        pass: process.env.SMTP_PASS.trim()
      }
    });
    const senderEmail = process.env.SMTP_FROM || process.env.SMTP_USER;
    const fromAddress = `"LeadDesk CRM" <${senderEmail}>`;
    return { transporter, fromAddress, isTestAccount: false };
  }
  try {
    const testAccount = await nodemailer.createTestAccount();
    const transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
    return {
      transporter,
      fromAddress: `"LeadDesk CRM" <${testAccount.user}>`,
      isTestAccount: true
    };
  } catch {
    const transporter = nodemailer.createTransport({ jsonTransport: true });
    return {
      transporter,
      fromAddress: `"LeadDesk CRM" <notifications@leaddesk.app>`,
      isTestAccount: true
    };
  }
}
async function verifySmtpConnection(config) {
  try {
    const { transporter } = await createTransporter(config);
    await transporter.verify();
    return {
      success: true,
      message: "SMTP connection verified successfully! Server is ready to deliver emails."
    };
  } catch (err) {
    return {
      success: false,
      message: err.message || "Failed to connect to SMTP server. Please verify host, port, user and pass."
    };
  }
}
async function sendFollowUpReminderEmail(params) {
  try {
    const { transporter, fromAddress, isTestAccount } = await createTransporter(params.smtpConfig);
    const stageBadgeLabels = {
      "2h_before": "2 Hours Left",
      "1h_before": "1 Hour Left",
      "10m_before": "10 Minutes Left",
      "at_time": "Due Now",
      "overdue": "Overdue"
    };
    const stageBadgeStyles = {
      "2h_before": { bg: "#F1F5F9", text: "#334155", border: "#CBD5E1" },
      "1h_before": { bg: "#F1F5F9", text: "#334155", border: "#CBD5E1" },
      "10m_before": { bg: "#FEF3C7", text: "#92400E", border: "#FDE68A" },
      "at_time": { bg: "#ECFDF5", text: "#065F46", border: "#A7F3D0" },
      "overdue": { bg: "#FFF1F2", text: "#9F1239", border: "#FECDD3" }
    };
    const badgeLabel = stageBadgeLabels[params.reminderStage] || "Reminder";
    const badgeStyle = stageBadgeStyles[params.reminderStage] || { bg: "#F1F5F9", text: "#334155", border: "#E2E8F0" };
    const waPhoneClean = params.leadPhone.replace(/[^0-9]/g, "");
    const waUrl = waPhoneClean ? `https://wa.me/${waPhoneClean}` : "";
    const cleanAppUrl = params.appUrl || "https://ais-dev-oebeqy2d7novbqcuvqgepd-65285170260.asia-southeast1.run.app";
    const leadLink = `${cleanAppUrl}#lead/${params.leadId}`;
    const formattedTime = new Date(params.scheduledTime).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
    const subjectLine = `${badgeLabel}: Follow-up with ${params.leadName} (${formattedTime})`;
    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subjectLine}</title>
</head>
<body style="margin: 0; padding: 32px 16px; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #0F172A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F8FAFC;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 520px; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; box-shadow: 0 1px 3px 0 rgba(15, 23, 42, 0.04); overflow: hidden;">
          
          <!-- Top Brand Bar -->
          <tr>
            <td style="padding: 24px 28px 16px 28px; border-bottom: 1px solid #F1F5F9;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left">
                    <span style="font-size: 13px; font-weight: 700; letter-spacing: 0.06em; color: #0F172A; text-transform: uppercase;">LeadDesk</span>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; padding: 4px 10px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; background-color: ${badgeStyle.bg}; color: ${badgeStyle.text}; border: 1px solid ${badgeStyle.border}; border-radius: 6px;">
                      ${badgeLabel}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Heading Content -->
          <tr>
            <td style="padding: 28px 28px 20px 28px;">
              <h1 style="margin: 0 0 8px 0; font-size: 18px; font-weight: 600; color: #0F172A; line-height: 1.35; letter-spacing: -0.01em;">
                Follow-up with ${params.leadName}
              </h1>
              <p style="margin: 0; font-size: 13px; color: #64748B; line-height: 1.5;">
                Scheduled for <strong style="color: #0F172A;">${formattedTime}</strong>.
              </p>
            </td>
          </tr>

          <!-- Details Table -->
          <tr>
            <td style="padding: 0 28px 24px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px;">
                <tr>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B; width: 35%;">
                    Contact
                  </td>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 13px; font-weight: 600; color: #0F172A;">
                    ${params.leadName}
                  </td>
                </tr>

                <tr>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;">
                    Phone / WhatsApp
                  </td>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #0F172A; font-family: monospace;">
                    ${params.leadPhone || "\u2014"}
                  </td>
                </tr>

                <tr>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;">
                    Objective
                  </td>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #334155;">
                    ${params.leadPurpose || "Follow-up consultation"}
                  </td>
                </tr>

                ${params.leadValue ? `<tr>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;">
                    Estimated Value
                  </td>
                  <td style="padding: 12px 16px; border-bottom: 1px solid #E2E8F0; font-size: 13px; font-weight: 600; color: #0F172A;">
                    ${params.leadValue.toLocaleString()}
                  </td>
                </tr>` : ""}

                ${params.summary ? `<tr>
                  <td colspan="2" style="padding: 12px 16px; font-size: 12px; color: #475569; line-height: 1.5; font-style: italic;">
                    &ldquo;${params.summary}&rdquo;
                  </td>
                </tr>` : ""}
              </table>
            </td>
          </tr>

          <!-- Action Buttons -->
          <tr>
            <td style="padding: 0 28px 28px 28px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="padding-right: 10px;">
                    <a href="${leadLink}" target="_blank" style="display: inline-block; background-color: #0F172A; color: #FFFFFF; font-size: 12px; font-weight: 600; text-decoration: none; padding: 10px 18px; border-radius: 6px; text-align: center;">
                      Open in CRM &rarr;
                    </a>
                  </td>
                  ${waUrl ? `<td>
                    <a href="${waUrl}" target="_blank" style="display: inline-block; background-color: #FFFFFF; color: #0F172A; border: 1px solid #CBD5E1; font-size: 12px; font-weight: 600; text-decoration: none; padding: 9px 16px; border-radius: 6px; text-align: center;">
                      Chat on WhatsApp
                    </a>
                  </td>` : ""}
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 18px 28px 24px 28px; background-color: #F8FAFC; border-top: 1px solid #F1F5F9; font-size: 11px; color: #64748B; line-height: 1.5;">
              <p style="margin: 0 0 4px 0;">This reminder was sent to <strong>${params.toEmail}</strong> from your LeadDesk Personal CRM.</p>
              <p style="margin: 0;">Manage alert cadences or configure custom SMTP in <strong>Settings &gt; Push &amp; Email Alerts</strong>.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();
    const plainText = `${badgeLabel}: Follow-up with ${params.leadName}

Scheduled for ${formattedTime}
Phone: ${params.leadPhone}
Objective: ${params.leadPurpose || "Follow-up"}
${params.leadValue ? `Value: ${params.leadValue.toLocaleString()}
` : ""}
Open in CRM: ${leadLink}
WhatsApp: ${waUrl}`;
    const info = await transporter.sendMail({
      from: fromAddress,
      to: params.toEmail,
      subject: subjectLine,
      html: htmlContent,
      text: plainText
    });
    const previewUrl = nodemailer.getTestMessageUrl(info);
    console.log(`[Email Service] Delivered reminder email to ${params.toEmail}. Message ID: ${info.messageId}`);
    if (previewUrl) {
      console.log(`[Email Service] Preview URL: ${previewUrl}`);
    }
    return {
      success: true,
      messageId: info.messageId,
      previewUrl,
      isTestAccount
    };
  } catch (err) {
    console.error("[Email Service] Failed to send reminder email:", err);
    return {
      success: false,
      error: err.message
    };
  }
}

// server/modules/notifications/notification.controller.ts
init_push_model();

// server/modules/notifications/push.service.ts
init_push_model();
import * as webpushNamespace from "web-push";
import fs from "fs";
import path from "path";
var webpush = webpushNamespace.default || webpushNamespace;
var configuredVapid = null;
var LOCAL_VAPID_FILE = path.resolve(process.cwd(), ".vapid-keys.json");
function normalizeSubject(raw) {
  const val = (raw || "").trim();
  if (!val) return "mailto:notifications@leaddesk.app";
  if (val.startsWith("mailto:") || val.startsWith("https://")) return val;
  if (val.includes("@")) return `mailto:${val}`;
  return "mailto:notifications@leaddesk.app";
}
function readLocalVapidFallback() {
  try {
    if (!fs.existsSync(LOCAL_VAPID_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(LOCAL_VAPID_FILE, "utf-8"));
    if (raw?.publicKey && raw?.privateKey) {
      return {
        id: "default_vapid",
        publicKey: raw.publicKey,
        privateKey: raw.privateKey,
        subject: normalizeSubject(raw.subject),
        createdAt: raw.createdAt || (/* @__PURE__ */ new Date()).toISOString()
      };
    }
  } catch {
  }
  return null;
}
function writeLocalVapidFallback(keys) {
  try {
    fs.writeFileSync(LOCAL_VAPID_FILE, JSON.stringify(keys, null, 2), { mode: 384 });
  } catch {
  }
}
async function ensureVapidConfigured() {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject = normalizeSubject(process.env.VAPID_SUBJECT);
  if (envPublic && envPrivate) {
    if (!configuredVapid || configuredVapid.publicKey !== envPublic) {
      configuredVapid = {
        id: "default_vapid",
        publicKey: envPublic,
        privateKey: envPrivate,
        subject: envSubject,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      webpush.setVapidDetails(envSubject, envPublic, envPrivate);
    }
    return configuredVapid;
  }
  if (configuredVapid) {
    return configuredVapid;
  }
  const stored = await VapidKeyRepository.get();
  if (stored) {
    configuredVapid = stored;
    webpush.setVapidDetails(normalizeSubject(stored.subject), stored.publicKey, stored.privateKey);
    return configuredVapid;
  }
  const local = readLocalVapidFallback();
  if (local) {
    await VapidKeyRepository.save(local);
    configuredVapid = local;
    webpush.setVapidDetails(normalizeSubject(local.subject), local.publicKey, local.privateKey);
    return configuredVapid;
  }
  const generated = webpush.generateVAPIDKeys();
  const saved = await VapidKeyRepository.save({
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject
  });
  writeLocalVapidFallback(saved);
  configuredVapid = saved;
  webpush.setVapidDetails(saved.subject, saved.publicKey, saved.privateKey);
  console.log("[WebPush] Generated and stored persistent VAPID keys.");
  return configuredVapid;
}
async function getVapidPublicKey() {
  const keys = await ensureVapidConfigured();
  return keys.publicKey;
}
async function sendWebPushToAll(payload) {
  await ensureVapidConfigured();
  const subscriptions = await PushSubscriptionRepository.getAll();
  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, total: 0, errors: [] };
  }
  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || "/android-chrome-192x192.png",
    badge: payload.badge || "/favicon-32x32.png",
    tag: payload.tag || "leaddesk-push",
    data: {
      url: payload.url || (payload.clientId ? `/#client/${payload.clientId}` : payload.leadId ? `/#lead/${payload.leadId}` : "/"),
      leadId: payload.leadId,
      clientId: payload.clientId,
      actionLabel: payload.actionLabel || (payload.clientId ? "Open Client" : "Open Lead")
    }
  });
  let sent = 0;
  let failed = 0;
  const errors = [];
  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime ?? null,
            keys: sub.keys
          },
          serialized,
          { TTL: 60 * 60 * 12 }
          // Keep deliverable for 12h if phone is temporarily offline
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscriptionRepository.removeByEndpoint(sub.endpoint);
          console.log("[WebPush] Removed expired subscription endpoint.");
        } else {
          const msg = err?.body || err?.message || `HTTP ${statusCode || "unknown"}`;
          errors.push(String(msg));
          console.warn("[WebPush] Failed to send push notification:", msg);
        }
      }
    })
  );
  return { sent, failed, total: subscriptions.length, errors };
}

// server/modules/notifications/reminder.scheduler.ts
init_lead_model();
init_client_model();
init_settings_model();
init_push_model();
function diffCalendarDays(targetDate, nowDate) {
  const a = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  const b = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  return Math.round((a.getTime() - b.getTime()) / (24 * 60 * 60 * 1e3));
}
function formatPlainAmount(val) {
  const safe = Number.isFinite(val) ? val : 0;
  return safe.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
async function runScheduledReminderCheck() {
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  const [leads, clients, settings] = await Promise.all([
    LeadRepository.getAll(),
    ClientRepository.getAll(),
    SettingsRepository.get()
  ]);
  let pushesSent = 0;
  let emailsSent = 0;
  const triggered = [];
  const now = Date.now();
  const nowDate = new Date(now);
  const todayKey = nowDate.toISOString().split("T")[0];
  const activeLeads = leads.filter(
    (l) => !l.archived && l.stage !== "Won" && l.stage !== "Lost" && Boolean(l.nextFollowUpAt)
  );
  for (const lead of activeLeads) {
    if (!lead.nextFollowUpAt) continue;
    const scheduledMs = new Date(lead.nextFollowUpAt).getTime();
    if (isNaN(scheduledMs)) continue;
    const diffMin = (scheduledMs - now) / (60 * 1e3);
    const leadName = lead.fullName || lead.whatsappNumber || "Lead Contact";
    const timeLabel = new Date(lead.nextFollowUpAt).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit"
    });
    let stage = null;
    let title = "";
    let body = "";
    if (diffMin > 105 && diffMin <= 130 && settings.remind2HoursBefore !== false) {
      stage = "2h_before";
      title = `Follow-up in 2 Hours: ${leadName}`;
      body = `Scheduled at ${timeLabel} (${lead.purpose || "Software project"}).`;
    } else if (diffMin > 45 && diffMin <= 70 && settings.remind1HourBefore !== false) {
      stage = "1h_before";
      title = `1 Hour Reminder: ${leadName}`;
      body = `Follow-up at ${timeLabel} via ${lead.followUpChannel || "WhatsApp"}.`;
    } else if (diffMin > 4 && diffMin <= 15 && settings.remind10MinBefore !== false) {
      stage = "10m_before";
      title = `10 Minutes Left: ${leadName}`;
      body = `Follow-up starting soon. Tap to open details and message on WhatsApp.`;
    } else if (diffMin >= -4 && diffMin <= 4 && settings.remindAtTime !== false) {
      stage = "at_time";
      title = `Follow-up Due Now: ${leadName}`;
      body = `Time to contact ${leadName} via ${lead.followUpChannel || "WhatsApp"}.`;
    } else if (diffMin < -5 && diffMin >= -1440 && settings.remindOverdue !== false) {
      stage = "overdue";
      const hoursOverdue = Math.abs(Math.round(diffMin / 60));
      title = `Overdue Follow-up: ${leadName}`;
      body = `Was due at ${timeLabel} (${hoursOverdue > 0 ? `${hoursOverdue}h overdue` : "missed"}).`;
    }
    if (!stage) continue;
    const bucket = Math.floor(scheduledMs / (1e3 * 60 * 15));
    const dedupeKey = `lead_${lead.id}_${stage}_${bucket}`;
    if (await SentReminderRepository.hasSent(dedupeKey)) {
      continue;
    }
    await SentReminderRepository.markSent(dedupeKey);
    if (settings.pushNotificationsEnabled !== false) {
      const pushRes = await sendWebPushToAll({
        title,
        body,
        tag: `lead-${lead.id}-${stage}`,
        leadId: lead.id,
        url: `/#lead/${lead.id}`,
        actionLabel: "Open Lead"
      });
      pushesSent += pushRes.sent;
    }
    if (settings.emailNotificationsEnabled !== false && settings.userEmail && settings.userEmail.includes("@")) {
      const emailRes = await sendFollowUpReminderEmail({
        toEmail: settings.userEmail.trim(),
        userName: settings.userName,
        leadId: lead.id,
        leadName,
        leadPhone: lead.whatsappNumber,
        leadPurpose: lead.purpose,
        leadValue: lead.estimatedValue,
        reminderStage: stage,
        scheduledTime: lead.nextFollowUpAt,
        summary: lead.summary || lead.followUpNote
      });
      if (emailRes.success) emailsSent += 1;
    }
    triggered.push({ type: "lead", id: lead.id, title, stage });
  }
  const activeClients = clients.filter((c) => !c.archived);
  for (const client of activeClients) {
    const payments = Array.isArray(client.payments) ? client.payments : [];
    const services = Array.isArray(client.recurringServices) ? client.recurringServices : [];
    const projectPaid = payments.filter(
      (p) => p.type === "down_payment" || p.type === "partial_payment" || p.type === "full_settlement"
    ).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const projectRemaining = client.hasProjectCredit ? Math.max(0, Number(client.totalProjectAmount || 0) - projectPaid) : 0;
    const candidates = [];
    if (projectRemaining > 0 && client.creditDueDate) {
      candidates.push({
        date: client.creditDueDate,
        label: "Remaining Credit",
        amount: projectRemaining
      });
    }
    for (const s of services) {
      if (s.status !== "Active") continue;
      const dueStr = s.nextDueDate || s.subscriptionEndDate;
      if (dueStr) {
        candidates.push({
          date: dueStr,
          label: s.title || s.category,
          amount: Number(s.amount || 0)
        });
      }
    }
    for (const item of candidates) {
      const dueDate = new Date(item.date);
      if (isNaN(dueDate.getTime())) continue;
      const daysDiff = diffCalendarDays(dueDate, nowDate);
      let stage = null;
      let title = "";
      let body = "";
      if (daysDiff < 0) {
        stage = "client_overdue";
        title = `Payment Overdue: ${client.fullName}`;
        body = `${item.label} (${formatPlainAmount(item.amount)}) is overdue by ${Math.abs(daysDiff)} day(s) for ${client.softwareName || "Software"}.`;
      } else if (daysDiff === 0) {
        stage = "client_due_today";
        title = `Payment Due Today: ${client.fullName}`;
        body = `${item.label} (${formatPlainAmount(item.amount)}) is due today for ${client.softwareName || "Software"}.`;
      } else if (daysDiff > 0 && daysDiff <= 3) {
        stage = "client_due_soon";
        title = `Renewal Due in ${daysDiff}d: ${client.fullName}`;
        body = `${item.label} (${formatPlainAmount(item.amount)}) expires on ${dueDate.toLocaleDateString("en-US")}.`;
      }
      if (!stage) continue;
      const dedupeKey = `client_${client.id}_${item.label}_${stage}_${todayKey}`;
      if (await SentReminderRepository.hasSent(dedupeKey)) {
        continue;
      }
      await SentReminderRepository.markSent(dedupeKey);
      if (settings.pushNotificationsEnabled !== false) {
        const pushRes = await sendWebPushToAll({
          title,
          body,
          tag: `client-${client.id}-${stage}`,
          clientId: client.id,
          url: `/#client/${client.id}`,
          actionLabel: "Open Client"
        });
        pushesSent += pushRes.sent;
      }
      triggered.push({ type: "client", id: client.id, title, stage });
    }
  }
  return {
    checkedAt,
    leadsChecked: activeLeads.length,
    clientsChecked: activeClients.length,
    pushesSent,
    emailsSent,
    triggered
  };
}

// server/modules/notifications/notification.controller.ts
var inMemoryLogs = [];
var recentAlertsCache = /* @__PURE__ */ new Map();
var getVapidKey = async (_req, res, next) => {
  try {
    const publicKey = await getVapidPublicKey();
    res.json({ success: true, data: { publicKey } });
  } catch (error) {
    next(error);
  }
};
var subscribePush = async (req, res, next) => {
  try {
    const subscription = req.body?.subscription || req.body;
    if (!subscription || typeof subscription.endpoint !== "string" || !subscription.endpoint.startsWith("https://") || !subscription.keys?.p256dh || !subscription.keys?.auth) {
      res.status(400).json({
        success: false,
        message: "Valid PushSubscription (endpoint, keys.p256dh, keys.auth) is required."
      });
      return;
    }
    const saved = await PushSubscriptionRepository.upsert({
      endpoint: subscription.endpoint,
      expirationTime: subscription.expirationTime ?? null,
      keys: {
        p256dh: String(subscription.keys.p256dh),
        auth: String(subscription.keys.auth)
      },
      userAgent: req.body?.userAgent || req.headers["user-agent"] || "",
      deviceLabel: req.body?.deviceLabel
    });
    const all = await PushSubscriptionRepository.getAll();
    res.status(201).json({
      success: true,
      data: {
        deviceLabel: saved.deviceLabel,
        connectedDevices: all.length
      }
    });
  } catch (error) {
    next(error);
  }
};
var unsubscribePush = async (req, res, next) => {
  try {
    const endpoint = req.body?.endpoint;
    if (!endpoint || typeof endpoint !== "string") {
      res.status(400).json({ success: false, message: "endpoint is required." });
      return;
    }
    await PushSubscriptionRepository.removeByEndpoint(endpoint);
    const all = await PushSubscriptionRepository.getAll();
    res.json({
      success: true,
      data: { connectedDevices: all.length }
    });
  } catch (error) {
    next(error);
  }
};
var getPushSubscriptionsStatus = async (_req, res, next) => {
  try {
    const all = await PushSubscriptionRepository.getAll();
    res.json({
      success: true,
      data: {
        count: all.length,
        devices: all.map((s) => ({
          deviceLabel: s.deviceLabel || "Browser Device",
          updatedAt: s.updatedAt,
          endpointPreview: `${s.endpoint.slice(0, 32)}...`
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};
var sendTestPush = async (req, res, next) => {
  try {
    const delaySeconds = Math.min(15, Math.max(0, Number(req.body?.delaySeconds || 0)));
    const title = typeof req.body?.title === "string" && req.body.title.trim() ? req.body.title.trim() : "LeadDesk Background Push Active";
    const body = typeof req.body?.body === "string" && req.body.body.trim() ? req.body.body.trim() : delaySeconds > 0 ? "Real server push delivered in the background \u2014 works even when LeadDesk is closed!" : "Your device is subscribed for background lead & client payment reminders.";
    const all = await PushSubscriptionRepository.getAll();
    if (all.length === 0) {
      res.status(400).json({
        success: false,
        message: 'No subscribed device found. Click "Enable Background Push" first.'
      });
      return;
    }
    if (delaySeconds > 0) {
      setTimeout(() => {
        sendWebPushToAll({
          title,
          body,
          tag: `leaddesk-test-${Date.now()}`,
          url: "/#follow-ups",
          actionLabel: "Open LeadDesk"
        }).catch((err) => console.warn("[WebPush] Delayed test push error:", err));
      }, delaySeconds * 1e3);
      res.json({
        success: true,
        data: {
          scheduled: true,
          delaySeconds,
          devices: all.length
        },
        message: `Push scheduled in ${delaySeconds}s \u2014 you can minimize or close the tab now!`
      });
      return;
    }
    const result = await sendWebPushToAll({
      title,
      body,
      tag: `leaddesk-test-${Date.now()}`,
      url: "/#follow-ups",
      actionLabel: "Open LeadDesk"
    });
    if (result.sent === 0) {
      res.status(500).json({
        success: false,
        message: result.errors[0] || "Push delivery failed. Please re-enable push notifications."
      });
      return;
    }
    res.json({
      success: true,
      data: result,
      message: `Real push delivered to ${result.sent} device(s)!`
    });
  } catch (error) {
    next(error);
  }
};
var runCronReminders = async (req, res, next) => {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (cronSecret) {
      const authHeader = req.headers.authorization || "";
      const querySecret = typeof req.query.secret === "string" ? req.query.secret : "";
      const isAuthorized = authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret;
      if (!isAuthorized) {
        res.status(401).json({ success: false, message: "Unauthorized cron request." });
        return;
      }
    }
    const summary = await runScheduledReminderCheck();
    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
};
var dispatchNotification = async (req, res, next) => {
  try {
    const {
      leadId,
      leadName,
      leadPhone,
      leadPurpose,
      leadValue,
      reminderStage,
      scheduledTime,
      summary,
      force = false,
      sendPush = false
    } = req.body;
    if (!leadId || !reminderStage) {
      res.status(400).json({ success: false, message: "leadId and reminderStage are required." });
      return;
    }
    const dedupKey = `${leadId}_${reminderStage}`;
    const now = Date.now();
    const lastSent = recentAlertsCache.get(dedupKey);
    if (!force && lastSent && now - lastSent < 60 * 60 * 1e3) {
      res.json({
        success: true,
        skipped: true,
        message: "Notification already dispatched recently for this milestone."
      });
      return;
    }
    const settings = await SettingsRepository.get();
    const toEmail = req.body.toEmail || settings.userEmail;
    let emailResult = { success: false };
    if (toEmail && toEmail.trim() !== "" && toEmail.includes("@")) {
      emailResult = await sendFollowUpReminderEmail({
        toEmail: toEmail.trim(),
        userName: settings.userName,
        leadId,
        leadName: leadName || "Lead Contact",
        leadPhone: leadPhone || "",
        leadPurpose,
        leadValue,
        reminderStage,
        scheduledTime: scheduledTime || (/* @__PURE__ */ new Date()).toISOString(),
        summary
      });
    }
    let pushResult = { sent: 0, failed: 0, total: 0 };
    if (sendPush && settings.pushNotificationsEnabled !== false) {
      pushResult = await sendWebPushToAll({
        title: `Follow-up Reminder: ${leadName || "Lead Contact"}`,
        body: summary || leadPurpose || "Scheduled follow-up due.",
        tag: `lead-${leadId}-${reminderStage}`,
        leadId,
        url: `/#lead/${leadId}`
      });
    }
    recentAlertsCache.set(dedupKey, now);
    const logItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      leadId,
      leadName: leadName || "Lead",
      reminderStage,
      channels: toEmail ? ["push", "email"] : ["push"],
      recipientEmail: toEmail,
      status: emailResult.success || !toEmail ? "sent" : "failed",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      previewUrl: emailResult.previewUrl
    };
    inMemoryLogs.unshift(logItem);
    if (inMemoryLogs.length > 50) inMemoryLogs.pop();
    res.json({
      success: true,
      data: {
        push: pushResult.sent > 0 || true,
        pushDeliveredCount: pushResult.sent,
        email: emailResult.success,
        recipientEmail: toEmail || null,
        previewUrl: emailResult.previewUrl || null,
        reminderStage
      }
    });
  } catch (error) {
    next(error);
  }
};
var verifySmtp = async (req, res, next) => {
  try {
    const config = req.body;
    if (!config.host || !config.user || !config.pass) {
      res.status(400).json({
        success: false,
        message: "Please provide SMTP host, username, and password."
      });
      return;
    }
    const result = await verifySmtpConnection(config);
    if (result.success) {
      res.json({ success: true, message: result.message });
    } else {
      res.status(400).json({ success: false, message: result.message });
    }
  } catch (error) {
    next(error);
  }
};
var sendTestEmail = async (req, res, next) => {
  try {
    const settings = await SettingsRepository.get();
    const toEmail = req.body.toEmail || req.body.email || settings.userEmail;
    if (!toEmail || !toEmail.trim() || !toEmail.includes("@")) {
      res.status(400).json({
        success: false,
        message: "No recipient email found. Please enter your email in Settings > Profile & Identity or in the test recipient field."
      });
      return;
    }
    const smtpConfig = req.body.smtpConfig && req.body.smtpConfig.host ? req.body.smtpConfig : void 0;
    const result = await sendFollowUpReminderEmail({
      toEmail: toEmail.trim(),
      userName: settings.userName || "Creator",
      leadId: "test-lead-001",
      leadName: "Alex Rivera (Demo Client)",
      leadPhone: "+1 415 555 2671",
      leadPurpose: "Software project (MVP)",
      leadValue: 15e4,
      reminderStage: "1h_before",
      scheduledTime: new Date(Date.now() + 60 * 60 * 1e3).toISOString(),
      summary: "Discussing Next.js SaaS migration and contract signing.",
      smtpConfig
    });
    if (result.success) {
      res.json({
        success: true,
        message: result.isTestAccount ? `Test reminder generated for ${toEmail} (Ethereal test preview created below).` : `Test reminder delivered to ${toEmail} via custom SMTP!`,
        previewUrl: result.previewUrl || null,
        recipient: toEmail,
        isTestAccount: result.isTestAccount
      });
    } else {
      res.status(500).json({
        success: false,
        message: `Email sending failed: ${result.error}`
      });
    }
  } catch (error) {
    next(error);
  }
};
var getNotificationLogs = async (_req, res, next) => {
  try {
    res.json({
      success: true,
      count: inMemoryLogs.length,
      data: inMemoryLogs
    });
  } catch (error) {
    next(error);
  }
};

// server/modules/notifications/notification.routes.ts
var router6 = Router6();
router6.get("/vapid-public-key", getVapidKey);
router6.post("/subscribe", subscribePush);
router6.post("/unsubscribe", unsubscribePush);
router6.get("/subscriptions", getPushSubscriptionsStatus);
router6.post("/test-push", sendTestPush);
router6.get("/cron", runCronReminders);
router6.post("/cron", runCronReminders);
router6.post("/dispatch", dispatchNotification);
router6.post("/test-email", sendTestEmail);
router6.post("/verify-smtp", verifySmtp);
router6.get("/history", getNotificationLogs);
var notification_routes_default = router6;

// server/middleware/errorHandler.ts
var errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  console.error(`[API Error ${statusCode}]`, err);
  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...process.env.NODE_ENV === "development" && { stack: err.stack }
  });
};

// server/app.ts
init_db();
import cors from "cors";
var createApp = () => {
  const app2 = express();
  app2.use(cors());
  app2.use(express.json({ limit: "10mb" }));
  app2.use(express.urlencoded({ extended: true }));
  app2.get(["/api/health", "/health"], (_req, res) => {
    res.json({
      status: "healthy",
      database: isMongoConnected() ? "mongodb" : "mock_memory",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app2.use(["/api/leads", "/leads"], lead_routes_default);
  app2.use(["/api/clients", "/clients"], client_routes_default);
  app2.use(["/api/templates", "/templates"], template_routes_default);
  app2.use(["/api/settings", "/settings"], settings_routes_default);
  app2.use(["/api/analytics", "/analytics"], analytics_routes_default);
  app2.use(["/api/notifications", "/notifications"], notification_routes_default);
  app2.use(errorHandler);
  return app2;
};

// api/_serverless.ts
init_db();
var app = createApp();
var dbPromise = null;
var ensureDb = () => {
  if (!dbPromise) {
    dbPromise = connectDatabase().catch((err) => {
      console.warn("[Vercel Serverless DB Warning]:", err);
      return false;
    });
  }
  return dbPromise;
};
function handler(req, res) {
  return new Promise((resolve, reject) => {
    res.on("finish", () => resolve());
    res.on("close", () => resolve());
    res.on("error", (err) => reject(err));
    ensureDb().then(() => {
      app(req, res, (err) => {
        if (err) {
          console.error("[Vercel Serverless Express Error]:", err);
          if (!res.headersSent) {
            res.status(500).json({ error: err.message || "Server error" });
          }
          return resolve();
        }
        if (!res.headersSent) {
          res.status(404).json({ error: "Endpoint not found" });
          return resolve();
        }
      });
    }).catch((err) => {
      console.error("[Vercel Serverless Handler Error]:", err);
      if (!res.headersSent) {
        res.status(500).json({ error: err.message || "Internal server error" });
      }
      resolve();
    });
  });
}
export {
  handler as default
};
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Vercel Serverless Function entry point
 */
