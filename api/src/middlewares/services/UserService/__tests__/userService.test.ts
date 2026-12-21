import { UserService } from "../UserService";
import { getPersonalisationBuilder } from "../getPersonalisationBuilder";

jest.mock("config", () => ({
  get(setting) {
    const templates = {
      "Notify.Template.affirmationUserConfirmation": "affirmation-template",
      "Notify.Template.affirmationUserConfirmationSimplified": "affirmation-simplified-template",
      "Notify.Template.cniUserConfirmation": "cni-template",
      "Notify.Template.cniUserConfirmationSimplified": "cni-simplified-template",
      "Notify.Template.cniUserPostalConfirmation": "cni-postal-template",
      "Notify.Template.mscUserConfirmation": "msc-template",
      "Notify.Template.cniMSCUserConfirmation": "cni-msc-template",
      "Notify.Template.exchangeUserConfirmation": "exchange-template",
      "Notify.Template.exchangeUserPostalConfirmation": "exchange-postal-template",
      "Notify.Template.certifyCopyAdultUserConfirmation": "certify-copy-adult-template",
      "Notify.Template.certifyCopyAdultUserPostalConfirmation": "certify-copy-adult-postal-template",
      "Notify.Template.certifyCopyChildUserConfirmation": "certify-copy-child-template",
      "Notify.Template.certifyCopyChildUserPostalConfirmation": "certify-copy-child-postal-template",
      "Notify.Template.requestDocument.J1": "request-document-j1",
      "Notify.Template.requestDocument.appointment": "request-document-appointment",
      "Notify.Template.requestDocument.courier": "request-document-courier",
      "Notify.Template.requestDocument.posted": "request-document-posted",
      "Notify.Template.requestDocument.indiaOrganTransplant": "request-document-india-organ",
      "Notify.Template.requestDocument.panamaDrivingLicence": "request-document-panama",
      "Notify.Template.requestDocument.vietnamResidency": "request-document-vietnam-residency",
      "Notify.Template.requestDocument.thailandCitizenship": "request-document-thailand-citizenship",
      "Notify.Template.requestDocument.andorraMSC": "request-document-andorra-msc",
      "Notify.Template.requestDocument.certificateOfCustomLaw": "request-document-custom-law",
    };
    return templates[setting];
  },
}));

jest.mock("../../UserService");
jest.mock("./../getPersonalisationBuilder");
const queueService = { sendToQueue: jest.fn() };
const userService = new UserService({ queueService });

(getPersonalisationBuilder as jest.Mock).mockReturnValue({
  inPerson: jest.fn().mockReturnValue({ key: "value" }),
  postal: jest.fn().mockReturnValue({ key: "value" }),
});

const sendEmailSpy = jest.spyOn(userService, "sendEmail");
beforeEach(() => {
  jest.clearAllMocks();
});

describe("sendEmailToUser - Marriage templates", () => {
  test.each`
    label                                         | answers                     | metadata                                                              | template
    ${"affirmation - legacy"}                     | ${{}}                       | ${{ type: "affirmation" }}                                            | ${"affirmation-template"}
    ${"affirmation - simplified"}                 | ${{}}                       | ${{ type: "affirmation", source: "simplified-marriage-v1" }}          | ${"affirmation-simplified-template"}
    ${"exchange - inPerson"}                      | ${{}}                       | ${{ type: "exchange" }}                | ${"exchange-template"}
    ${"exchange - postal"}                        | ${{}}                       | ${{ type: "exchange", postal: true }}  | ${"exchange-postal-template"}
    ${"exchange - croatia"}                       | ${{ country: "Croatia" }}   | ${{ type: "exchange" }}                | ${"exchange-template"}
    ${"exchange - postal"}                        | ${{}}                       | ${{ type: "exchange", postal: false }} | ${"exchange-template"}
    ${"cni - defaults to cni"}                    | ${{}}                       | ${{ type: "cni" }}                     | ${"cni-template"}
    ${"cni - country supports postal / delivery"} | ${{ country: "Bulgaria" }}  | ${{ type: "cni", postal: true }}       | ${"cni-postal-template"}
    ${"cni - simplified"}                         | ${{ country: "Bulgaria" }}  | ${{ type: "cni", source: "simplified-marriage-v1" }}                  | ${"cni-simplified-template"}
    ${"cni - simplified, postal"}                 | ${{ country: "Bulgaria" }}  | ${{ type: "cni", postal: true, source: "simplified-marriage-v1" }}    | ${"cni-simplified-template"}
    ${"cni - simplified, explicit cni service"}   | ${{ service: "cni" }}       | ${{ type: "cni", source: "simplified-marriage-v1" }}                  | ${"cni-simplified-template"}
    ${"cni - msc"}                                | ${{ service: "msc" }}       | ${{ type: "cni" }}                     | ${"msc-template"}
    ${"cni - defaults to cni"}                    | ${{ service: "cniAndMsc" }} | ${{ type: "cni" }}                     | ${"cni-msc-template"}
  `(`$template is returned for $label`, async ({ answers, metadata, template }) => {
    await userService.sendEmailToUser({ answers, metadata });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        template,
      })
    );
  });

  test("cni - simplified adds the same extra personalisation as simplified affirmation", async () => {
    await userService.sendEmailToUser({
      answers: { firstName: "test", emailAddress: "test@example.com", country: "Italy", isCivilPartnership: "true" },
      metadata: { type: "cni", source: "simplified-marriage-v1", reference: "ref" },
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        template: "cni-simplified-template",
        options: expect.objectContaining({
          personalisation: expect.objectContaining({
            duration: expect.any(String),
            ceremonyType: "civil partnership",
            registrationType: "civil partnerships",
            previousNames: false,
          }),
        }),
      })
    );
  });

  test("affirmation - simplified adds previousNames when either name-change path exists", async () => {
    await userService.sendEmailToUser({
      answers: {
        firstName: "test",
        emailAddress: "test@example.com",
        country: "Italy",
        nameChangedByMarriage: "name changed more than once",
        nameChangedByDeedPoll: "false",
        previousNameByMarriage: "No",
        previousNameByDeedPoll: "No",
      },
      metadata: {
        type: "affirmation",
        source: "simplified-marriage-v1",
        reference: "ref",
      },
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          personalisation: expect.objectContaining({
            previousNames: true,
          }),
        }),
      })
    );
  });

  test("affirmation - simplified adds civil partnership ceremony wording", async () => {
    await userService.sendEmailToUser({
      answers: {
        firstName: "test",
        emailAddress: "test@example.com",
        country: "Italy",
        isCivilPartnership: "true",
      },
      metadata: {
        type: "affirmation",
        source: "simplified-marriage-v1",
        reference: "ref",
      },
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          personalisation: expect.objectContaining({
            ceremonyType: "civil partnership",
            registrationType: "civil partnerships",
          }),
        }),
      })
    );
  });

  test("affirmation - legacy does not add simplified ceremony wording", async () => {
    await userService.sendEmailToUser({
      answers: {
        firstName: "test",
        emailAddress: "test@example.com",
        country: "Italy",
      },
      metadata: {
        type: "affirmation",
        reference: "ref",
      },
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          personalisation: { key: "value" },
        }),
      })
    );
  });

  test("affirmation - simplified does not add previousNames for explicit negative values", async () => {
    await userService.sendEmailToUser({
      answers: {
        firstName: "test",
        emailAddress: "test@example.com",
        country: "Italy",
        nameChangedByMarriage: "No",
        nameChangedByDeedPoll: "false",
        previousNameByMarriage: "No",
        previousNameByDeedPoll: "Old Name",
      },
      metadata: {
        type: "affirmation",
        source: "simplified-marriage-v1",
        reference: "ref",
      },
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          personalisation: expect.objectContaining({
            previousNames: false,
          }),
        }),
      })
    );
  });

  test("affirmation - simplified adds previousNames for deed poll YesMoreThanOnce", async () => {
    await userService.sendEmailToUser({
      answers: {
        firstName: "test",
        emailAddress: "test@example.com",
        country: "Italy",
        nameChangedByMarriage: "no",
        nameChangedByDeedPoll: "YesMoreThanOnce",
      },
      metadata: {
        type: "affirmation",
        source: "simplified-marriage-v1",
        reference: "ref",
      },
    });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          personalisation: expect.objectContaining({
            previousNames: true,
          }),
        }),
      })
    );
  });
});

describe("sendEmailToUser - certifyCopy", () => {
  test.each`
    label                 | answers                                                            | template
    ${"adult - inPerson"} | ${{ over18: true, country: "Greece" }}                             | ${"certify-copy-adult-template"}
    ${"adult - postal"}   | ${{ over18: true, applicationType: "postal", country: "Greece" }}  | ${"certify-copy-adult-postal-template"}
    ${"child - inPerson"} | ${{ over18: false, country: "Greece" }}                            | ${"certify-copy-child-template"}
    ${"child - postal"}   | ${{ over18: false, applicationType: "postal", country: "Greece" }} | ${"certify-copy-child-postal-template"}
  `(`$template is returned for $label`, async ({ answers, template }) => {
    const metadata = { reference: "ref", type: "certifyCopy" };

    const additionalContexts = {
      certifyCopy: {
        countries: {
          Greece: { postal: "HYBRID" },
        },
      },
    };

    await userService.sendEmailToUser({ answers, metadata, additionalContexts });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        template,
      })
    );
  });
});

describe("sendEmailToUser - requestDocument", () => {
  test.each`
    document                                                                  | template
    ${"USA - J1 visa no objection statement"}                                 | ${"request-document-j1"}
    ${"Democratic Republic of the Congo - consular certificate"}              | ${"request-document-appointment"}
    ${"Vietnam - letter to support a permanent residency application"}        | ${"request-document-vietnam-residency"}
    ${"Panama - certificate of entitlement for a Panamanian driving licence"} | ${"request-document-panama"}
    ${"India - letter to access Indian state or national archives"}           | ${"request-document-courier"}
    ${"India - organ transplant letter"}                                      | ${"request-document-india-organ"}
    ${"India - letter of introduction for admission to an Indian university"} | ${"request-document-courier"}
    ${"Thailand - letter supporting Thai citizenship"}                        | ${"request-document-thailand-citizenship"}
    ${"Luxembourg - certificate of custom law"}                               | ${"request-document-custom-law"}
    ${"Belgium - certificate of custom law"}                                  | ${"request-document-custom-law"}
    ${"Andorra - MSC"}                                                        | ${"request-document-andorra-msc"}
    ${"Mexico - criminal record certificate letter"}                          | ${"request-document-courier"}
  `(`$template is used for $document`, async ({ document, template }) => {
    const metadata = { reference: "ref", type: "requestDocument" };
    const answers = { serviceType: document };
    await userService.sendEmailToUser({ answers, metadata });

    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        template,
      })
    );
  });

  describe("letter of no objection to adopt a child", () => {
    const baseAnswers = {
      firstName: "test",
      serviceType: "letter of no objection to adopt a child",
    };

    const metadata = { reference: "ref", type: "requestDocument" };

    describe.each`
      country                   | post                                                | template
      ${"India"}                | ${"the British Deputy High Commission Chandigarh"}  | ${"request-document-courier"}
      ${"India"}                | ${"the British Deputy High Commission Chennai"}     | ${"request-document-courier"}
      ${"India"}                | ${"the British Nationals Assistance Office Goa"}    | ${"request-document-courier"}
      ${"India"}                | ${"the British Deputy High Commission Kolkata"}     | ${"request-document-courier"}
      ${"India"}                | ${"the British Deputy High Commission Mumbai"}      | ${"request-document-courier"}
      ${"India"}                | ${"the British High Commission New Delhi"}          | ${"request-document-courier"}
      ${"Vietnam"}              | ${"the British Embassy Hanoi"}                      | ${"request-document-appointment"}
      ${"Vietnam"}              | ${"the British Consulate General Ho Chi Minh City"} | ${"request-document-appointment"}
      ${"United Arab Emirates"} | ${"the British Embassy Abu Dhabi"}                  | ${"request-document-appointment"}
      ${"United Arab Emirates"} | ${"the British Embassy Dubai"}                      | ${"request-document-appointment"}
    `(`$country with multiple posts`, ({ country, post, template }) => {
      const answers = {
        ...baseAnswers,
        ...(post && { post }),
        applicationCountry: country,
      };

      test(`returns ${template}`, async () => {
        await userService.sendEmailToUser({ answers, metadata });
        const sendEmailCall = sendEmailSpy.mock.calls[0][0];

        expect(sendEmailCall.template).toBe(template);
      });

      test("returns correct personalisations", async () => {
        await userService.sendEmailToUser({ answers, metadata });
        const sendEmailCall = sendEmailSpy.mock.calls[0][0];
        const { personalisation } = sendEmailCall.options;

        expect(personalisation.firstName).toBe("test");
        expect(personalisation.post).toBe(post);
      });
    });

    describe.each`
      country                    | expectedPost                       | template
      ${"Thailand"}              | ${"the British Embassy Bangkok"}   | ${"request-document-posted"}
    `(`$country with defaulted posts`, ({ country, expectedPost, template }) => {
      const answers = {
        firstName: "test",
        serviceType: "letter of no objection to adopt a child",
        applicationCountry: country,
      };

      test(`returns ${template}`, async () => {
        await userService.sendEmailToUser({ answers, metadata });
        const sendEmailCall = sendEmailSpy.mock.calls[0][0];

        expect(sendEmailCall.template).toBe(template);
      });

      test("returns correct personalisations", async () => {
        await userService.sendEmailToUser({ answers, metadata });
        const sendEmailCall = sendEmailSpy.mock.calls[0][0];
        const { personalisation } = sendEmailCall.options;

        expect(personalisation.firstName).toBe("test");
        expect(personalisation.post).toBe(expectedPost);
      });
    });
  });
});
