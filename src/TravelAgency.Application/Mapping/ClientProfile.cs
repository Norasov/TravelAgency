using AutoMapper;
using TravelAgency.Application.Features.Clients;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class ClientProfile : Profile
{
    public ClientProfile()
    {
        // Телефон нормализуется сервисом отдельно, поэтому из DTO не копируется.
        // Язык и валюта показа копируются, только если заданы: пустое поле не сбрасывает выбор клиента.
        CreateMap<CreateClientDto, Client>(MemberList.Source)
            .ForMember(d => d.Phone, o => o.Ignore())
            .ForSourceMember(s => s.Phone, o => o.DoNotValidate())
            .ForMember(d => d.PreferredLanguage, o => o.Condition(s => s.PreferredLanguage != null))
            .ForMember(d => d.DisplayCurrency, o => o.Condition(s => s.DisplayCurrency != null));
        CreateMap<UpdateClientDto, Client>(MemberList.Source)
            .ForMember(d => d.Phone, o => o.Ignore())
            .ForSourceMember(s => s.Phone, o => o.DoNotValidate())
            .ForMember(d => d.PreferredLanguage, o => o.Condition(s => s.PreferredLanguage != null))
            .ForMember(d => d.DisplayCurrency, o => o.Condition(s => s.DisplayCurrency != null));
        CreateMap<Client, ClientListItemDto>()
            .ForMember(d => d.FullName, o => o.MapFrom(s =>
                s.LastName + " " + s.FirstName + (s.MiddleName != null ? " " + s.MiddleName : "")));
        CreateMap<Client, ClientDto>()
            .ForMember(d => d.HasAccount, o => o.MapFrom(s => s.UserId != null))
            .ForMember(d => d.TotalPurchases, o => o.Ignore())
            .ForMember(d => d.CompletedTrips, o => o.Ignore())
            .ForMember(d => d.Bookings, o => o.Ignore());
    }
}
